import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { clip, canonical } from "@/lib/seo";
import { cityCollections } from "@/lib/collections";
import { ArrowRight, Users } from "lucide-react";
import { AllocationBar } from "@/components/allocation-bar";
import { CreatorChip } from "@/components/creator";
import { Photo } from "@/components/photo";
import {
  getDestination,
  getDestinationSlugs,
  getEsimPlans,
  getPosts,
  getStays,
  getTrips,
} from "@/lib/data";
import { CityNext } from "@/components/city-next";
import { CityNutshell } from "@/components/city-nutshell";
import { destinationFaq } from "@/lib/faq";
import { FaqList } from "@/components/faq-list";
import { UpdatedOn } from "@/components/updated-on";
import { LiveWeather } from "@/components/live-weather";
import { getEditor } from "@/lib/editor";
import { categoryLabel, mostlyPriced, tierLabel } from "@/lib/format";
import { Money } from "@/components/money";
import { PriceScopeCovers, PriceScopeLine } from "@/components/price-scope";
import { placeHref, placePhotoKey, placeQuery } from "@/lib/place";
import { Thumb } from "@/components/thumb";
import { TripCard } from "@/components/trip-card";
import { PlaceHover } from "@/components/place-hover";
import { PlaceList } from "./place-list";
import { PlaceMiniCard } from "./place-profile";
import type { ItemCategory } from "@/generated/prisma/enums";

/** One line in place of the full bar legend: where most of the money goes. */
function SpendNote({
  allocation,
}: {
  allocation: { category: ItemCategory; pct: number }[];
}) {
  const top = allocation.reduce((a, b) => (b.pct > a.pct ? b : a));
  return (
    <p className="mt-1.5 text-xs text-muted">
      Mostly {categoryLabel[top.category].toLowerCase()} ({Math.round(top.pct)}
      %)
    </p>
  );
}

export async function generateStaticParams() {
  return getDestinationSlugs();
}

export async function generateMetadata({
  params,
}: PageProps<"/destinations/[slug]">): Promise<Metadata> {
  const d = await getDestination((await params).slug);
  return d
    ? {
        title: `${d.name} itineraries from travel creators`,
        description: clip(d.summary),
        ...canonical(`/destinations/${d.slug}`),
      }
    : {};
}

export default async function DestinationPage({
  params,
}: PageProps<"/destinations/[slug]">) {
  const [destination, editor] = await Promise.all([
    getDestination((await params).slug),
    getEditor(),
  ]);
  if (!destination) notFound();
  const { creatorCount, consensus } = destination;
  const [esimPlans, posts, stays, allTrips] = await Promise.all([
    getEsimPlans(destination.country),
    getPosts(destination.slug),
    getStays(destination.slug),
    getTrips(),
  ]);
  const trips = allTrips.filter((t) => t.cities.some((c) => c.slug === destination.slug));
  const faq = destinationFaq(destination, esimPlans);

  // The spots most creators share, as a strip between the routes and the full list.
  const agreed = consensus
    .filter((p) => p.creators.length >= 2 && p.skippedBy.length === 0)
    .slice(0, 5);

  return (
    <>
      {/* Routes first: they are what the "Routes" tab promises, and on a phone the facts below pushed them two screens down. */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold">Pick your route</h2>
        <p className="mt-1 text-sm text-muted">
          Day-by-day plans from independent creators.
          <span className="md:hidden"> Swipe to compare.</span>
        </p>
        <div className="mt-4 flex snap-x snap-mandatory gap-4 overflow-x-auto pb-2 md:grid md:grid-cols-3 md:overflow-visible">
          {destination.routes.map((r) => (
            // The title link stretches over the whole card, so the creator name can open its own profile card.
            <article
              key={r.slug}
              className="relative flex min-w-[78%] snap-start flex-col overflow-hidden rounded-2xl border border-line bg-card p-5 transition hover:border-accent sm:min-w-[320px] md:min-w-0 has-[a:focus-visible]:ring-2 has-[a:focus-visible]:ring-accent"
            >
              {r.photos.length > 0 && (
                <div className="-mx-5 -mt-5 mb-4 grid h-32 grid-cols-3 gap-0.5">
                  {r.photos.map((url, n) => (
                    <Thumb
                      key={url}
                      url={url}
                      alt={destination.name}
                      category="EXPERIENCE"
                      sizes="(min-width: 768px) 360px, 80vw"
                      // One photo fills the strip; two split 2:1; three sit side by side.
                      className={`h-full ${r.photos.length === 1 ? "col-span-3" : r.photos.length === 2 && n === 0 ? "col-span-2" : ""}`}
                    />
                  ))}
                </div>
              )}
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium uppercase tracking-wide text-accent">
                  {tierLabel[r.tier]}
                </span>
                <span className="text-xs text-muted">
                  {r.days} {r.days === 1 ? "day" : "days"} · {r.scope.stops}{" "}
                  {r.scope.stops === 1 ? "stop" : "stops"}
                </span>
              </div>
              <h3 className="mt-1 font-semibold">
                <Link
                  href={`/itineraries/${r.slug}`}
                  className="after:absolute after:inset-0 focus-visible:outline-none"
                >
                  {r.title}
                </Link>
              </h3>
              <p className="relative z-10 mt-1 flex flex-wrap items-center gap-1.5 self-start text-sm text-muted">
                by <CreatorChip creator={r.creator} />
              </p>
              {r.editorTake && (
                <p className="mt-2 line-clamp-2 border-l-2 border-accent pl-2 text-sm text-muted">
                  <span className="font-medium text-foreground">
                    {editor.name}&apos;s take:{" "}
                  </span>
                  {r.editorTake}
                </p>
              )}
              {r.totalCents > 0 && mostlyPriced(r) ? (
                <>
                  <p className="mt-3 text-2xl font-semibold tabular-nums">
                    <Money cents={r.totalCents} />
                  </p>
                  <p className="text-xs text-muted">per person</p>
                  <PriceScopeLine scope={r.scope} className="mt-1" />
                  <PriceScopeCovers scope={r.scope} className="mb-4" />
                  <div className="mt-auto">
                    <AllocationBar allocation={r.allocation} legend={false} />
                    {r.allocation.length > 0 && (
                      <SpendNote allocation={r.allocation} />
                    )}
                  </div>
                </>
              ) : (
                <p className="mt-3 text-sm text-muted">
                  {r.totalCents > 0
                    ? `Partly priced: ${r.stops - r.unpricedCount} of ${r.stops} stops`
                    : "No prices listed"}
                </p>
              )}
              <p className="mt-4 flex items-center gap-1 text-sm font-medium text-accent">
                See the full plan <ArrowRight className="size-4" aria-hidden />
              </p>
            </article>
          ))}
        </div>
        <CityNext d={destination} />
      </section>

      {trips.length > 0 && (
        <section id="trips" className="mt-12 scroll-mt-6">
          <h2 className="text-xl font-semibold">Trips through {destination.name}</h2>
          <p className="mt-1 text-sm text-muted">Longer plans that stop here on the way round {destination.country}.</p>
          <div className="mt-4 grid gap-3 lg:grid-cols-2">
            {trips.map((t) => (
              <TripCard key={t.slug} trip={t} here={destination.slug} />
            ))}
          </div>
        </section>
      )}

      <CityNutshell d={destination} stays={stays} />
      {creatorCount > 1 && agreed.length >= 3 && (
        <section
          className="mb-8 rounded-2xl border border-line bg-card p-4 sm:p-5"
          aria-labelledby="agreed-heading"
        >
          <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
            <h2 id="agreed-heading" className="text-xl font-semibold">
              Top 5 picks
            </h2>
            <a
              href="#agree"
              className="text-sm font-medium text-accent hover:underline"
            >
              All {consensus.length} places ↓
            </a>
          </div>
          <ol className="-mx-4 mt-4 flex snap-x gap-3 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:mx-0 sm:grid sm:grid-cols-5 sm:overflow-visible sm:px-0">
            {agreed.map((p, i) => (
              <li key={p.slug} className="w-40 shrink-0 snap-start sm:w-auto">
                <PlaceHover
                  href={placeHref(destination.slug, p.slug)}
                  name={p.name}
                  infoAt="top-2 right-2"
                  card={<PlaceMiniCard p={p} destination={destination.slug} creatorCount={creatorCount} />}
                >
                  <span className="group relative block aspect-[4/5] overflow-hidden rounded-xl">
                    <Photo
                      photoKey={placePhotoKey(destination.slug, p)}
                      query={placeQuery(p.name, destination.name)}
                      category={p.category}
                      website={p.website}
                      alt={p.name}
                      sizes="260px"
                      credit={false}
                      className="size-full transition duration-300 group-hover:scale-105"
                    />
                    <span className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/10 to-transparent" />
                    <span className="absolute top-2.5 left-3 font-display text-2xl font-semibold text-white drop-shadow">
                      {i + 1}
                    </span>
                    <span className="absolute inset-x-0 bottom-0 p-2.5 text-white">
                      <span className="block font-semibold leading-tight text-balance">
                        {p.name}
                      </span>
                      <span className="mt-0.5 block text-xs text-white/85">
                        {p.creators.length} of {creatorCount} creators
                      </span>
                    </span>
                  </span>
                </PlaceHover>
              </li>
            ))}
          </ol>
        </section>
      )}
      {destination.center && <LiveWeather slug={destination.slug} name={destination.name} />}
      <section id="agree" className="mt-12 scroll-mt-6">
        <h2 className="flex items-center gap-2 text-xl font-semibold">
          <Users className="size-5 text-accent" aria-hidden />{" "}
          {creatorCount > 1 ? "Every place, most-picked first" : `Places ${destination.routes[0]?.creator.name ?? "the creator"} picked`}
        </h2>
        <p className="mt-1 text-sm text-muted">
          {creatorCount > 1
            ? "Tap + to add to your trip."
            : `From one creator so far.`}{" "}
          <Link
            href={`/destinations/${destination.slug}/best`}
            className="font-medium text-accent hover:underline"
          >
            Top picks, ranked
          </Link>
        </p>
        <PlaceList destination={destination} limit />
      </section>

      <PlanYourWay d={destination} />

      {posts.length > 0 && (
        <section className="mt-12">
          <h2 className="text-xl font-semibold">From the blog</h2>
          <ul className="mt-4 divide-y divide-line rounded-2xl border border-line bg-card">
            {posts.slice(0, 5).map((p) => (
              <li key={p.slug}>
                <Link
                  href={`/blog/${p.slug}`}
                  className="flex items-center justify-between gap-3 p-4 hover:text-accent"
                >
                  <span>
                    <span className="font-medium">{p.title}</span>
                    {p.excerpt && (
                      <span className="mt-0.5 line-clamp-1 block text-sm text-muted">
                        {p.excerpt}
                      </span>
                    )}
                  </span>
                  <ArrowRight className="size-4 shrink-0" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <FaqList
        title={`${destination.name} questions travellers ask`}
        faq={faq}
      />
      <UpdatedOn date={destination.updatedAt} />
    </>
  );
}

/** Shortcuts into the city's list pages: by trip length, budget style, food and neighbourhood. */
function PlanYourWay({ d }: { d: NonNullable<Awaited<ReturnType<typeof getDestination>>> }) {
  const c = cityCollections(d);
  const base = `/destinations/${d.slug}`;
  const links = [
    ...c.lengths.map((n) => [`${base}/days/${n}`, `${n} ${n === 1 ? "day" : "days"} in ${d.name}`]),
    ...(c.budget ? [[`${base}/on-a-budget`, `${d.name} on a budget`]] : []),
    ...(c.midRange ? [[`${base}/mid-range`, `Mid-range ${d.name}`]] : []),
    ...(c.luxury ? [[`${base}/luxury`, `Luxury ${d.name}`]] : []),
    ...(c.eat ? [[`${base}/eat`, `Where to eat`]] : []),
    ...c.areas.map((a) => [`${base}/areas/${a.slug}`, `Things to do in ${a.name}`]),
  ];
  if (!links.length) return null;
  return (
    <section className="mt-12">
      <h2 className="text-xl font-semibold">Plan your way</h2>
      <ul className="mt-3 flex flex-wrap gap-2">
        {links.map(([href, label]) => (
          <li key={href}>
            <Link
              href={href}
              className="inline-flex items-center gap-1.5 rounded-full border border-line bg-card px-3.5 py-1.5 text-sm hover:border-accent"
            >
              {label}
              <ArrowRight className="size-3.5 text-accent" aria-hidden />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
