import type { Metadata } from "next";
import { PageGuide } from "@/components/page-guide";
import { StopDetails } from "@/components/stop-details";
import { YouTubeEmbed } from "@/components/youtube-embed";
import { youtubeId, youtubeStart } from "@/lib/youtube";
import { getEmbed } from "@/lib/oembed";
import { UpdatedOn } from "@/components/updated-on";
import Link from "next/link";
import { Fragment } from "react";
import { notFound } from "next/navigation";
import { siteUrl } from "@/lib/email";
import { breadcrumbJsonLd, clip, ldJson, canonical } from "@/lib/seo";
import { kindEyebrow } from "@/lib/post-kinds";
import {
  ArrowRight,
  Car,
  ExternalLink,
  Map as MapIcon,
  MapPin,
} from "lucide-react";
import { DayTabs } from "@/components/day-tabs";
import { SampleBanner } from "@/components/sample-banner";
import { CreatorChip } from "@/components/creator";
import { CreatorNoticeLine, SupportCreator } from "@/components/creator-notice";
import { AddItemButton, AddRouteButton } from "@/components/add-to-cart";
import type { CartItem } from "@/lib/cart-store";
import { toCartItem } from "@/lib/cart-item";
import { getDestination, getItinerary, getItinerarySlugs, getPostsForRoute } from "@/lib/data";
import { type Gap, routeGaps } from "@/lib/gaps";
import { cachedPhotoPairs } from "@/lib/photos";
import { GapPicks } from "./gap-picks";
import { categoryName, sentimentLabel, tierLabel } from "@/lib/format";
import { Money, Price } from "@/components/money";
import {
  dayColor,
  dayLegs,
  formatMinutes,
  googleMapsPlaceUrl,
  googleMapsRouteUrl,
  hasPin,
} from "@/lib/map";
import { DriveSummary, LegHint } from "@/components/road-time";
import { placeHref, placePhotoKey } from "@/lib/place";
import { countryHref } from "@/lib/countries";
import { TripMap, type MapGroup, type MapStop } from "@/components/trip-map";
import { EditorTake } from "@/components/editor-take";
import { CouponCode } from "@/components/coupon-code";
import { getEditor } from "@/lib/editor";
import { Thumb } from "@/components/thumb";
import { Snapshots } from "@/components/snapshots";
import { convertCents, FALLBACK_RATES } from "@/lib/currency";
import { dayPace, PACE_HINT, type Pace } from "@/lib/pace";
import { priceScope } from "@/lib/price-scope";
import { PriceScopeFold } from "@/components/price-scope";

/** "Read the full guide on saltinourhair.com", or "Watch the full video on YouTube". */
function fullGuideLabel(url: string) {
  const host = new URL(url).hostname.replace(/^(www|m)\./, "");
  if (/youtube\.com|youtu\.be/.test(host))
    return "Watch the full video on YouTube";
  if (/instagram\.com/.test(host)) return "See the full post on Instagram";
  if (/tiktok\.com/.test(host)) return "Watch the full video on TikTok";
  return `Read the full guide on ${host}`;
}

/** Day numbers the creator gives no plan for, before schedule[index] (or, past the end, up to the route's length). */
function restDays(schedule: { day: number }[], index: number, days: number) {
  const from = (schedule[index - 1]?.day ?? 0) + 1;
  const to = schedule[index]?.day ?? days + 1;
  return Array.from({ length: Math.max(0, to - from) }, (_, n) => from + n);
}

function FreeDay({ day, creator }: { day: number; creator: string }) {
  return (
    <div className="flex items-center gap-3 rounded-2xl border border-dashed border-line px-4 py-3">
      <span
        className="inline-flex size-9 shrink-0 items-center justify-center rounded-full border border-line text-sm font-semibold text-muted"
        aria-hidden
      >
        {day}
      </span>
      <p className="text-sm text-muted">
        <span className="font-semibold text-foreground">Day {day}</span> · Free
        day: {creator} gives no plan for it.
      </p>
    </div>
  );
}

type Stop = NonNullable<
  Awaited<ReturnType<typeof getItinerary>>
>["schedule"][number]["items"][number];

/** The stop's place page, when its city has pages (a multi-city trip's stop in a small town has none). */
const stopHref = (i: Stop) => (i.placeSlug && i.city.listed ? placeHref(i.city.slug, i.placeSlug) : undefined);

/** Everything about one stop, shown when its row is tapped. */
function StopCard({
  item,
  leg,
}: {
  item: Stop;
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
            {item.priceCheckedAt &&
              ` · checked ${new Date(item.priceCheckedAt).toLocaleDateString("en-GB", { month: "short", year: "numeric", timeZone: "UTC" })}`}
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

export async function generateStaticParams() {
  return getItinerarySlugs();
}

export async function generateMetadata({
  params,
}: PageProps<"/itineraries/[slug]">): Promise<Metadata> {
  const it = await getItinerary((await params).slug);
  if (!it) return {};
  // "One week in Bali" alone matches few searches; add the city when missing and the creator's name.
  const city = it.title.toLowerCase().includes(it.destination.name.toLowerCase()) ? "" : ` in ${it.destination.name}`;
  const title = `${it.title}${city}`;
  return {
    // Titles past about 60 characters get cut in results, so the creator's name goes only where it fits.
    title: title.length + it.creator.name.length <= 50 ? `${title}, by ${it.creator.name}` : title,
    description: clip(it.summary),
    ...canonical(`/itineraries/${it.slug}`),
  };
}

export default async function ItineraryPage({
  params,
}: PageProps<"/itineraries/[slug]">) {
  const { slug } = await params;
  const [it, editor, posts] = await Promise.all([
    getItinerary(slug),
    getEditor(),
    getPostsForRoute(slug),
  ]);
  if (!it) notFound();
  // Days missing food, sights or (for the whole route) a hotel get other creators' nearby picks.
  const city = await getDestination(it.destination.slug);
  const gaps = city
    ? routeGaps(
        it.schedule.map(({ day, items }) => ({ day, items: items.filter((i) => !i.closedNote) })),
        it.days,
        it.creator.handle,
        city,
      )
    : new Map<number, never[]>();
  const gapPlaces = [...gaps.values()].flatMap((g) => g.flatMap((x) => x.picks.map((p) => p.place)));
  const cached = new Map(
    await cachedPhotoPairs(gapPlaces.filter((p) => !p.photos[0]).map((p) => placePhotoKey(it.destination.slug, p))),
  );
  const gapPhotos = new Map(
    gapPlaces.map((p) => [p.slug, p.photos[0] ?? cached.get(placePhotoKey(it.destination.slug, p)) ?? null]),
  );
  const fullGuide = fullGuideLabel(it.sourceUrl);
  // A multi-city trip belongs to its country: back goes to the country page, and the cities it passes show in order.
  const trip = !it.destination.listed;
  const back = trip ? countryHref(it.destination.country) : `/destinations/${it.destination.slug}`;
  const tripCities = trip
    ? [
        ...new Map(
          it.schedule.flatMap(({ items }) => items.filter((i) => i.placeSlug).map((i) => [i.city.name, i.city])),
        ).values(),
      ]
    : [];
  // The photo strip needs two photos to show; without it (or a video) the header stays one column.
  const photoCount = it.schedule
    .flatMap(({ items }) => items)
    .filter((i) => i.photoUrl && i.sentiment !== "AVOID").length;
  const video = youtubeId(it.sourceUrl);
  // The video's own title and channel, shown on the player like YouTube does (oEmbed, cached for 30 days).
  const videoInfo = video ? await getEmbed(it.sourceUrl) : null;

  // Places the creator says to skip, and closed ones, stay listed but out of the route bundle (and its total).
  const skipped = new Set(
    it.schedule.flatMap(({ items }) =>
      items.filter((i) => i.sentiment === "AVOID" || i.closedNote).map((i) => i.id),
    ),
  );
  const cartItems = new Map<string, CartItem>(
    it.schedule.flatMap(({ items }) =>
      items.map((i) => [i.id, toCartItem(i, it)]),
    ),
  );

  // Each day's stops are numbered in order; the same number shows on the map pin and in the list.
  const pinNumber = new Map<string, number>();
  const stops: MapStop[] = [];
  const groups: MapGroup[] = [];
  const drive = new Map<number, ReturnType<typeof dayLegs>>();
  for (const { day, items } of it.schedule) {
    const pinned = items.filter((i) => i.sentiment !== "AVOID").filter(hasPin);
    drive.set(day, dayLegs(pinned));
    pinned.forEach((i, n) => {
      pinNumber.set(i.id, n + 1);
      stops.push({
        key: i.id,
        lat: i.lat,
        lng: i.lng,
        label: String(n + 1),
        color: dayColor(day - 1),
        title: i.name,
        subtitle: `Day ${day} · ${categoryName[i.category]}`,
        href: googleMapsPlaceUrl(i.name, i.city.name),
        group: day,
        cartId: i.id,
      });
    });
    if (pinned.length)
      groups.push({
        id: day,
        label: `Day ${day}`,
        color: dayColor(day - 1),
        routeUrl: googleMapsRouteUrl(pinned),
      });
  }

  const kept = it.schedule.flatMap(({ items }) =>
    items.filter((i) => i.sentiment !== "AVOID" && !i.closedNote),
  );
  const priced = kept.filter((i) => i.priceCents !== null).length;
  const scope = priceScope(kept);
  // How full each day is, for the day headers and a warning up top when some days try to do too much.
  const paces = new Map(
    it.schedule.map(({ day, items }) => [
      day,
      dayPace(
        items.filter((i) => i.sentiment !== "AVOID" && !i.closedNote),
        drive.get(day)?.total ?? 0,
      ),
    ]),
  );
  const veryFull = [...paces].filter(([, p]) => p?.level === "very-full").map(([day]) => day);
  const optionalCount = kept.filter((i) => i.sentiment === "OPTIONAL").length;
  const plannedDays = it.schedule.length || 1;

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "TouristTrip",
    name: it.title,
    description: it.summary,
    url: `${siteUrl()}/itineraries/${it.slug}`,
    // A trip has no author in schema.org; the creator's own post is what it is "subject of".
    subjectOf: {
      "@type": "CreativeWork",
      url: it.sourceUrl,
      author: { "@type": "Person", name: it.creator.name, ...(it.creator.profileUrl && { url: it.creator.profileUrl }) },
    },
    itinerary: {
      "@type": "ItemList",
      itemListElement: kept.map((i, n) => ({ "@type": "ListItem", position: n + 1, name: i.name })),
    },
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={ldJson(jsonLd)} />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={ldJson(
          breadcrumbJsonLd([
            ["Home", "/"],
            [it.destination.name, back],
            [it.title, `/itineraries/${it.slug}`],
          ]),
        )}
      />
      {it.destination.isSample && <SampleBanner />}
      <Link href={back} className="text-sm text-muted hover:text-foreground">
        ← {it.destination.name}
      </Link>
      {it.coverUrl ? (
        <div className="relative mt-4 h-52 overflow-hidden rounded-2xl sm:h-72">
          <Thumb
            url={it.coverUrl}
            alt={it.destination.name}
            category="EXPERIENCE"
            sizes="(min-width: 1536px) 1536px, 100vw"
            className="size-full"
            priority
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent" />
          <div className="absolute inset-x-0 bottom-0 p-5 text-white">
            <p className="eyebrow text-white/85">{tierLabel[it.tier]}</p>
            <h1 className="text-3xl font-semibold tracking-tight text-balance sm:text-4xl">
              {it.title}
            </h1>
          </div>
        </div>
      ) : (
        <>
          <p className="mt-4 text-xs font-medium uppercase tracking-wide text-accent">
            {tierLabel[it.tier]}
          </p>
          <h1 className="text-3xl font-semibold tracking-tight">{it.title}</h1>
        </>
      )}
      {/* Wide screens: the facts and buttons on the left, the trip in photos (and video) beside them. */}
      <div
        className={
          video || photoCount >= 2
            ? "xl:grid xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] xl:items-start xl:gap-10"
            : ""
        }
      >
        <div>
          {/* One line of facts instead of a row of tiles. Each "· part" is one unit, so a wrapped line never starts with a
              dangling dot. */}
          <p className="mt-3 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-muted">
            by <CreatorChip creator={it.creator} />{" "}
            <span>
              · {it.days} {it.days === 1 ? "day" : "days"}
            </span>
            <span>· {kept.length} stops</span>
            {plannedDays > 1 && kept.length / plannedDays >= 2 && (
              <span>· ~{Math.round(kept.length / plannedDays)} a day</span>
            )}
            {optionalCount > 0 && <span>· {optionalCount} optional</span>}
            {it.totalCents > 0 && (
              <span
                title={
                  priced < kept.length
                    ? `${priced} of ${kept.length} stops have a price`
                    : undefined
                }
              >
                ·{" "}
                <span className="font-medium text-foreground">
                  <Money cents={it.totalCents} />
                  {priced < kept.length && "+"}
                </span>
                {priced < kept.length && " in listed prices"}
              </span>
            )}
            <span>
              · <UpdatedOn date={it.updatedAt} className="text-sm" />
            </span>
          </p>
          {tripCities.length > 1 && (
            <p className="mt-2 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-sm">
              <MapIcon className="size-4 text-accent" aria-hidden />
              {tripCities.map((c, n) => (
                <span key={c.slug + c.name}>
                  {n > 0 && <span className="text-muted">→ </span>}
                  {c.listed ? (
                    <Link href={`/destinations/${c.slug}`} className="font-medium underline-offset-2 hover:underline">
                      {c.name}
                    </Link>
                  ) : (
                    <span className="font-medium">{c.name}</span>
                  )}
                </span>
              ))}
            </p>
          )}
          {it.totalCents > 0 && <PriceScopeFold scope={scope} className="mt-1.5" />}
          {veryFull.length > 0 && (
            <p className="mt-2 max-w-2xl rounded-xl bg-amber-500/10 px-3 py-2 text-sm text-amber-800 dark:text-amber-200">
              {veryFull.length === 1 ? `Day ${veryFull[0]} is` : `Days ${veryFull.join(", ")} are`} very full. Treat this
              route as a menu: pick the stops you care about
              {optionalCount > 0 ? " and drop the ones marked optional" : ""}.
            </p>
          )}
          <CreatorNoticeLine name={it.creator.name} className="mt-2 max-w-2xl" />
          <p className="mt-3 max-w-2xl">{it.summary}</p>
          {/* The main action comes straight after the summary; full width on phones. */}
          <div className="mt-4">
            <AddRouteButton
              items={[...cartItems.values()].filter((c) => !skipped.has(c.id))}
              days={it.days}
              className="w-full justify-center sm:w-auto"
            />
            <p className="mt-2 text-sm text-muted">
              Or tap <span className="font-semibold text-accent">+</span> on a stop to add just that one.
            </p>
            <p className="mt-1 text-sm text-muted">
              Going with friends?{" "}
              <Link href="/split-travel-costs" className="underline">
                Split the costs
              </Link>
            </p>
          </div>
          <a
            href={it.sourceUrl}
            rel="noopener noreferrer"
            target="_blank"
            className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-accent px-4 py-1.5 text-sm font-medium text-accent transition hover:bg-accent hover:text-background"
          >
            {fullGuide} <ExternalLink className="size-3.5" aria-hidden />
          </a>
          {(it.editorTake || it.editorPros.length > 0 || it.editorCons.length > 0) && (
            <EditorTake
              editor={editor}
              take={it.editorTake}
              pros={it.editorPros}
              cons={it.editorCons}
              creator={it.creator.name}
            />
          )}
          {posts.map((p) => (
            <Link
              key={p.slug}
              href={`/blog/${p.slug}`}
              className="mt-3 flex max-w-2xl items-center justify-between gap-3 rounded-2xl border border-accent/30 bg-accent/5 p-4 hover:border-accent"
            >
              <span>
                <span className="eyebrow block">{kindEyebrow(p.kind, p.authorName ?? editor.name)}</span>
                <span className="font-semibold">{p.title}</span>
              </span>
              <ArrowRight className="size-5 shrink-0 text-accent" aria-hidden />
            </Link>
          ))}
          <p className="mt-3 text-sm">
            <Link
              href={`/creators/${it.creator.handle}`}
              className="inline-flex min-h-11 items-center text-muted underline hover:text-foreground sm:min-h-0"
            >
              More from {it.creator.name}
            </Link>
          </p>
          <PageGuide id="itinerary" className="mt-6" />
        </div>
        <div>
          <Snapshots
            className="mt-6 xl:mt-3"
            shots={it.schedule.flatMap(({ day, items }) =>
              items
                .filter((i) => i.photoUrl && i.sentiment !== "AVOID")
                .map((i) => ({
                  id: i.id,
                  url: i.photoUrl!,
                  caption: i.name,
                  label: `Day ${day}`,
                  href: stopHref(i),
                  card: (
                    <div className="max-h-[60vh] overflow-y-auto">
                      <p className="eyebrow">
                        Day {day} · {i.area ? `${i.area} · ` : ""}
                        {categoryName[i.category]}
                      </p>
                      <p className="mt-1 font-display text-lg font-semibold leading-snug">{i.name}</p>
                      <p className="text-sm text-muted tabular-nums">
                        <Price item={i} />
                      </p>
                      {i.note && (
                        <p className="mt-2 text-sm">
                          <span className="font-medium">{it.creator.name}:</span> {i.note}
                        </p>
                      )}
                      {i.blurb && <p className="mt-2 text-sm text-muted">{i.blurb}</p>}
                      {stopHref(i) && (
                        <Link
                          href={stopHref(i)!}
                          className="mt-3 inline-flex items-center gap-1 text-sm font-medium text-accent hover:underline"
                        >
                          Open place <ArrowRight className="size-4" aria-hidden />
                        </Link>
                      )}
                    </div>
                  ),
                })),
            )}
          />
          {video && (
            <div className={photoCount >= 2 ? "mt-5" : "mt-6 xl:mt-4"}>
              <YouTubeEmbed
                id={video}
                title={videoInfo?.title ?? `${it.title} by ${it.creator.name}`}
                channel={videoInfo?.authorName ?? it.creator.name}
                start={youtubeStart(it.sourceUrl)}
              />
            </div>
          )}
        </div>
      </div>

      {/* On wide screens the map sits beside the days and stays in view while you scroll them. */}
      {/* On phones the days come first and the map after them, so the plan starts right under the header. */}
      <div className="flex flex-col lg:mt-10 lg:grid lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:items-start lg:gap-8">
        {stops.length > 0 && (
          <section className="order-2 mt-10 lg:order-none lg:sticky lg:top-4 lg:col-start-2 lg:row-start-1 lg:mt-0">
            <h2 className="mb-3 flex items-center gap-2 text-xl font-semibold">
              <MapIcon className="size-5 text-accent" aria-hidden /> Where
              you&apos;ll go
            </h2>
            <TripMap
              stops={stops}
              groups={groups}
              connect
              className="h-72 sm:h-96 lg:h-[calc(100vh-11rem)]"
            />
          </section>
        )}

        <div className="order-1 mt-10 lg:order-none lg:col-start-1 lg:row-start-1 lg:mt-0">
          <DayTimeline
            schedule={it.schedule}
            cartItems={cartItems}
            drive={drive}
            pinNumber={pinNumber}
            routeUrls={new Map(groups.map((g) => [g.id, g.routeUrl]))}
            destination={it.destination.slug}
            days={it.days}
            creator={it.creator.name}
            gaps={gaps}
            gapPhotos={gapPhotos}
            paces={paces}
          />
        </div>
      </div>

      <SupportCreator
        creator={it.creator}
        sourceUrl={it.sourceUrl}
        className="mt-10"
      />
    </>
  );
}

/** "Full day · ~7 h", plus how many stops are optional; amber when the day is very full. */
function PacePill({ pace }: { pace: Pace | null }) {
  if (!pace) return null;
  return (
    <span
      title={PACE_HINT}
      className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs ${
        pace.level === "very-full"
          ? "bg-amber-500/15 font-medium text-amber-700 dark:text-amber-300"
          : "bg-line text-muted"
      }`}
    >
      {pace.label} · ~{pace.hours} h{pace.optional > 0 && ` · ${pace.optional} optional`}
    </span>
  );
}

/** "Ubud to Tegallalang", or "Around Canggu", from the areas the day's stops sit in. */
function dayAreas(items: Stop[]) {
  const areas = [...new Set(items.map((i) => i.area).filter((a): a is string => !!a))];
  const title = !areas.length ? null : areas.length === 1 ? `Around ${areas[0]}` : `${areas[0]} to ${areas.at(-1)}`;
  return { title, areas };
}

/**
 * The route as a timeline: day tabs that stick to the top, then each day with its title, area pills, and its stops
 * down a line, with the drive between them. Tapping a stop opens its full details.
 */
function DayTimeline({
  schedule,
  cartItems,
  drive,
  pinNumber,
  routeUrls,
  destination,
  days,
  creator,
  gaps,
  gapPhotos,
  paces,
}: {
  schedule: { day: number; items: Stop[] }[];
  cartItems: Map<string, CartItem>;
  drive: Map<number, ReturnType<typeof dayLegs>>;
  pinNumber: Map<string, number>;
  routeUrls: Map<number, string | null | undefined>;
  destination: string;
  days: number;
  creator: string;
  gaps: Map<number, Gap[]>;
  gapPhotos: Map<string, string | null>;
  paces: Map<number, Pace | null>;
}) {
  return (
    <div>
      {schedule.length > 1 && <DayTabs days={schedule.map((d) => d.day)} />}
      <div className="mt-6 space-y-10">
        {schedule.map(({ day, items }, index) => {
          const going = items.filter((i) => i.sentiment !== "AVOID" && !i.closedNote);
          const { title, areas } = dayAreas(going);
          // In USD, like the route total: prices can be in local currency.
          const cost = going.reduce(
            (n, i) => n + convertCents((i.priceCents ?? 0) * i.quantity, i.currency, "USD", FALLBACK_RATES).cents,
            0,
          );
          const legs = drive.get(day)?.legs;
          const routeUrl = routeUrls.get(day);
          return (
            <Fragment key={day}>
              {restDays(schedule, index, days).map((rest) => (
                <FreeDay key={rest} day={rest} creator={creator} />
              ))}
              <section id={`day-${day}`} className="scroll-mt-16">
                <header className="flex items-start gap-3">
                  <span
                    className="mt-1 inline-flex size-3.5 shrink-0 rounded-full ring-4 ring-background"
                    style={{ background: dayColor(day - 1) }}
                    aria-hidden
                  />
                  <div className="min-w-0">
                    <p className="eyebrow">Day {day}</p>
                    <h2 className="font-display text-2xl font-semibold tracking-tight">{title ?? `Day ${day}`}</h2>
                    <p className="mt-0.5 flex flex-wrap items-center gap-x-2">
                      <span className="text-sm text-muted tabular-nums">
                        {going.length} {going.length === 1 ? "stop" : "stops"}
                        {cost > 0 && (
                          <>
                            {" · "}
                            <Money cents={cost} />
                          </>
                        )}
                      </span>
                      <PacePill pace={paces.get(day) ?? null} />
                      <DriveSummary
                        minutes={drive.get(day)?.total ?? 0}
                        far={drive.get(day)?.far}
                        flight={drive.get(day)?.flight}
                      />
                    </p>
                    {areas.length > 1 && (
                      <ul className="mt-2 flex flex-wrap gap-1.5">
                        {areas.map((a) => (
                          <li
                            key={a}
                            className="inline-flex items-center gap-1 rounded-full border border-line bg-card px-2.5 py-0.5 text-xs"
                          >
                            <MapPin className="size-3 text-accent" aria-hidden /> {a}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </header>

                <ol className="mt-4 ml-[6px] border-l border-line-strong pl-5 sm:pl-6">
                  {items.map((item) => {
                    const leg = legs?.get(item.id);
                    const skip = item.sentiment === "AVOID";
                    const pin = pinNumber.get(item.id);
                    return (
                      <li key={item.id} className="relative pb-6 last:pb-1">
                        <span
                          className="absolute top-2 -left-[25px] size-2.5 rounded-full ring-4 ring-background sm:-left-[29px]"
                          style={{ background: skip ? "var(--color-line-strong)" : dayColor(day - 1) }}
                          aria-hidden
                        />
                        {leg && leg.minutes > 0 && (
                          <p className="-mt-3 mb-2 flex items-center gap-1 text-xs text-muted">
                            <Car className="size-3" aria-hidden /> ~{formatMinutes(leg.minutes)} drive
                            {leg.km > 0 && ` · ${leg.km} km`}
                          </p>
                        )}
                        <div className="flex items-start gap-2">
                          <StopDetails
                            label={item.name}
                            className="-m-1.5 block min-w-0 flex-1 rounded-xl p-1.5 text-left transition hover:bg-line/40 focus-visible:outline-2 focus-visible:outline-accent"
                            row={
                              <>
                                <span className="flex items-start gap-3">
                                  <span className="min-w-0 flex-1">
                                    <span className="block text-xs text-muted">
                                      {pin && (
                                        <span
                                          className="mr-1.5 inline-flex size-4 items-center justify-center rounded-full align-[-2px] text-[10px] font-semibold text-white"
                                          style={{ background: dayColor(day - 1) }}
                                          title="Pin number on the map"
                                        >
                                          {pin}
                                        </span>
                                      )}
                                      {categoryName[item.category]}
                                      {item.area && ` · ${item.area}`}
                                    </span>
                                    <span className="block text-lg leading-snug font-medium">
                                      {item.name}
                                      {item.sentiment === "MUST_VISIT" && (
                                        <span className="ml-2 rounded-full bg-accent-soft px-2 py-0.5 align-middle text-xs font-medium text-accent">
                                          {sentimentLabel.MUST_VISIT}
                                        </span>
                                      )}
                                      {item.sentiment === "OPTIONAL" && (
                                        <span className="ml-2 rounded-full bg-line px-2 py-0.5 align-middle text-xs font-normal text-muted">
                                          {sentimentLabel.OPTIONAL}
                                        </span>
                                      )}
                                      {(skip || item.closedNote) && (
                                        <span className="ml-2 rounded-full bg-red-100 px-2 py-0.5 align-middle text-xs font-medium text-red-700 dark:bg-red-950 dark:text-red-300">
                                          {skip ? sentimentLabel.AVOID : "Closed"}
                                        </span>
                                      )}
                                    </span>
                                    {item.note && (
                                      <span className="mt-0.5 line-clamp-2 block text-sm text-muted">{item.note}</span>
                                    )}
                                  </span>
                                  <span
                                    className={`shrink-0 pt-4 text-right text-sm tabular-nums ${item.priceCents === null ? "max-w-28 truncate text-muted" : ""}`}
                                  >
                                    <Price item={item} />
                                  </span>
                                </span>
                                {item.photoUrl && (
                                  <Thumb
                                    url={item.photoUrl}
                                    alt={item.name}
                                    category={item.category}
                                    className={`mt-2 aspect-[4/3] w-40 rounded-xl sm:w-52 ${skip ? "opacity-50 grayscale" : ""}`}
                                  />
                                )}
                              </>
                            }
                          >
                            <StopCard item={item} leg={leg} />
                          </StopDetails>
                          {/* "Skip it" stays out of the whole-route bundle, but the traveller can still add it. */}
                          <div className="shrink-0 pt-3">
                            <AddItemButton item={cartItems.get(item.id)!} />
                          </div>
                        </div>
                      </li>
                    );
                  })}
                </ol>
                {gaps.has(day) && (
                  <div className="mt-2 ml-[26px] overflow-hidden rounded-xl border border-line sm:ml-[30px] [&>div]:border-t-0">
                    <GapPicks gaps={gaps.get(day)!} day={day} creator={creator} city={destination} photos={gapPhotos} />
                  </div>
                )}
                {routeUrl && (
                  <p className="mt-1 ml-[26px] text-sm sm:ml-[30px]">
                    <a
                      href={routeUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-medium text-accent hover:underline"
                    >
                      Open Day {day} in Google Maps <ExternalLink className="size-3.5" aria-hidden />
                    </a>
                  </p>
                )}
              </section>
            </Fragment>
          );
        })}
        {restDays(schedule, schedule.length, days).map((rest) => (
          <FreeDay key={rest} day={rest} creator={creator} />
        ))}
      </div>
    </div>
  );
}
