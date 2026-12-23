import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { getClaimProfileOn, getCreator, getCreatorHandles, getCreators } from "@/lib/data";
import { SimilarCreators } from "@/components/similar-creators";
import { CreatorSocials } from "@/components/creator";
import { CreatorAvatar } from "@/components/creator-avatar";
import { CreatorTrips } from "@/components/creator-trips";
import { ClaimProfile, CreatorNoticeLine, SupportCreator } from "@/components/creator-notice";
import { SOCIALS } from "@/lib/creator-links";
import { siteUrl } from "@/lib/email";
import { ldJson, canonical, clip } from "@/lib/seo";

export async function generateStaticParams() {
  return getCreatorHandles();
}

export async function generateMetadata({ params }: PageProps<"/creators/[handle]">): Promise<Metadata> {
  const c = await getCreator((await params).handle);
  if (!c) return {};
  const cities = [...new Set(c.itineraries.map((it) => it.destination.name))];
  const list = cities.length > 1 ? `${cities.slice(0, -1).join(", ")} and ${cities.at(-1)}` : cities[0];
  const n = c.itineraries.length;
  // As many cities as fit in a title Google shows whole (" · Creatour" comes after).
  const fit = (k: number) =>
    k >= cities.length ? list : `${cities.slice(0, k).join(", ")} and more`;
  const lead = `${c.name} itineraries: `;
  const k = [cities.length, 3, 2, 1].find((k) => (lead + fit(k)).length <= 58) ?? 1;
  const top = cities.length ? fit(k) : null;
  // People search the creator's name: lead with what they'll find, not the bio.
  return {
    title: top ? clip(lead + top, 58) : `${c.name}: travel itineraries`,
    description: clip(
      `${n} ${c.name} ${n === 1 ? "itinerary" : "itineraries"}${list ? ` for ${list}` : ""}, day by day with every stop, prices and a map.${c.bio ? ` ${c.bio}` : ""}`,
    ),
    ...canonical(`/creators/${c.handle}`),
  };
}

export default async function CreatorPage({ params }: PageProps<"/creators/[handle]">) {
  const handle = (await params).handle;
  const [creator, claim, all] = await Promise.all([getCreator(handle), getClaimProfileOn(), getCreators()]);
  if (!creator) notFound();

  const trips = creator.itineraries;
  const cities = new Set(trips.map((it) => it.destination.slug)).size;
  const days = trips.reduce((n, it) => n + it.days, 0);

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "ProfilePage",
    url: `${siteUrl()}/creators/${creator.handle}`,
    mainEntity: {
      "@type": "Person",
      name: creator.name,
      description: creator.bio ?? undefined,
      url: creator.profileUrl,
      sameAs: SOCIALS.map((s) => creator[s.key]).filter(Boolean),
    },
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={ldJson(jsonLd)} />
      <Link href="/creators" className="inline-flex items-center gap-1 text-sm text-muted hover:text-foreground">
        <ChevronLeft className="size-4" aria-hidden />
        All creators
      </Link>
      {/* One grid, so a phone reads header, routes, then the support box, while wide screens keep the box beside the header. */}
      <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_24rem] lg:items-start lg:gap-x-10">
        <div className="lg:col-start-1 lg:row-start-1">
          <div className="mt-3 flex items-center gap-4">
            <CreatorAvatar creator={creator} size="lg" />
            <div className="min-w-0">
              <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">{creator.name}</h1>
              <p className="text-sm text-muted">
                {trips.length} {trips.length === 1 ? "trip" : "trips"} · {cities} {cities === 1 ? "city" : "cities"} ·{" "}
                {days} days of plans
              </p>
            </div>
          </div>
          {creator.bio && <p className="mt-3 max-w-2xl text-pretty">{creator.bio}</p>}
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <CreatorSocials creator={creator} />
          </div>
          <CreatorNoticeLine name={creator.name} className="mt-3 max-w-2xl" />
        </div>
        <section className="mt-8 lg:col-span-2 lg:row-start-2">
          <h2 className="text-xl font-semibold">{cities > 1 ? "Where are you going?" : "Their plan"}</h2>
          <CreatorTrips trips={trips} />
        </section>
        <SupportCreator creator={creator} notice={false} className="mt-10 lg:col-start-2 lg:row-start-1 lg:mt-3" />
      </div>
      <SimilarCreators handle={creator.handle} creators={all} />
      {claim && <ClaimProfile name={creator.name} className="mt-10" />}
    </>
  );
}
