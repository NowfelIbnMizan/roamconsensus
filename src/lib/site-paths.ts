import { collectionPaths } from "@/lib/collections";
import { countryHref, getCountries } from "@/lib/countries";
import { CONSENSUS_PREVIEW } from "@/app/destinations/[slug]/(sections)/preview";
import { getCreatorHandles, getDestination, getDestinationSlugs, getItinerarySlugs, getPlaceParams, getPosts } from "@/lib/data";

/** City tabs that are worth indexing. */
export const DESTINATION_TABS = ["", "/best", "/stay", "/when", "/before", "/budget", "/esim", "/compare"];

export const destinationPaths = (slug: string) => DESTINATION_TABS.map((tab) => `/destinations/${slug}${tab}`);

/** Every public page, as site-relative paths: the sitemap and "tell Bing about everything" both use it. */
export async function sitePaths() {
  const [destinations, itineraries, places, creators, posts] = await Promise.all([
    getDestinationSlugs(),
    getItinerarySlugs(),
    getPlaceParams(),
    getCreatorHandles(),
    getPosts(),
  ]);
  const [cities, countries] = await Promise.all([
    Promise.all(destinations.map((d) => getDestination(d.slug))),
    getCountries(),
  ]);
  return [
    "/",
    "/visa",
    "/split-travel-costs",
    "/split-travel-costs/splitwise-alternative",
    "/about",
    "/contact",
    "/privacy",
    "/terms",
    "/disclosure",
    "/creators",
    "/itineraries",
    "/quiz",
    "/blog",
    ...posts.map((p) => `/blog/${p.slug}`),
    ...creators.map((c) => `/creators/${c.handle}`),
    ...countries.map((c) => countryHref(c.name)),
    ...destinations.flatMap((d) => destinationPaths(d.slug)),
    // A city with no more places than its own page shows never links to the full list, so it isn't listed.
    ...cities.flatMap((d) =>
      d && d.consensus.length > CONSENSUS_PREVIEW ? [`/destinations/${d.slug}/places`] : [],
    ),
    ...cities.flatMap((d) => (d ? collectionPaths(d) : [])),
    ...itineraries.map((i) => `/itineraries/${i.slug}`),
    ...places.map((p) => `/destinations/${p.slug}/places/${p.place}`),
  ];
}
