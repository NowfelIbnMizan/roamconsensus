/**
 * Cache tags for site content. Every page Vercel rebuilds counts against its monthly write quota and reads the
 * database again, so an admin save refreshes only the pages that show what changed (src/lib/admin/refresh.ts).
 *
 * Every cached read carries CONTENT_TAG as well: clearing that one still refreshes the whole site. Vercel keeps at
 * most 128 tags per page, so tag by city, route or creator, never by place.
 */
export const CONTENT_TAG = "content";

export const tags = {
  /** Which cities exist, and their names (footer on every page). */
  cities: "cities",
  /** The city list with route counts. */
  destinations: "destinations",
  /** One city's own pages: its routes, places, tips, months and budget. */
  city: (slug: string) => `city:${slug}`,
  /** The place pages of one city. */
  places: (city: string) => `places:${city}`,
  /** Photo lookups of one city's places and its cover. */
  photos: (city: string) => `photos:${city}`,
  /** One route's page. */
  route: (slug: string) => `route:${slug}`,
  /** Lists over every route: home, finder, quiz. */
  routes: "routes",
  /** Multi-city trips. */
  trips: "trips",
  /** The creator list. */
  creators: "creators",
  creator: (handle: string) => `creator:${handle}`,
  /** Search, sitemap and the lists of page addresses. */
  index: "index",
  esim: (country: string) => `esim:${country}`,
  posts: "posts",
  post: (slug: string) => `post:${slug}`,
  /** Posts shown on a city page or a route page. */
  cityPosts: (city: string) => `posts:city:${city}`,
  routePosts: (route: string) => `posts:route:${route}`,
  /** Whether the footer shows the Blog link (every page). */
  blogLink: "blog-link",
  editor: "editor",
  aboutPhotos: "about-photos",
  claim: "claim-profile",
  intro: (path: string) => `intro:${path}`,
};

/** The city in a photo key: "place:bali:ubud-palace:site" and "destination:bali" both give "bali". */
export const photoCity = (key: string) => key.split(":")[1] ?? "";
