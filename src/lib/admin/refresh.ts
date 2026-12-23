import type { Prisma } from "@/generated/prisma/client";
import { tags } from "@/lib/content-tags";
import { db } from "@/lib/db";
import { POSTS_BEFORE_BLOG_LINK } from "@/lib/post-kinds";

/**
 * Every tag that covers a set of routes: their own pages, the cities they and their stops belong to, their creators,
 * the posts about them, and the lists over all routes. Work it out before a delete, when the links are still there.
 * `withCities` false leaves the cities out, for a change to one stop: the route's other cities show nothing of it.
 */
export async function routeTags(where: Prisma.ItineraryWhereInput, withCities = true) {
  const routes = await db.itinerary.findMany({
    where,
    select: {
      slug: true,
      creator: { select: { handle: true } },
      destination: { select: { slug: true, listed: true } },
      items: { select: { place: { select: { destination: { select: { slug: true } } } } } },
      posts: { select: { slug: true } },
      comparedIn: { select: { slug: true } },
    },
  });
  const cities = routes.flatMap((r) => [
    r.destination.slug,
    ...r.items.flatMap((i) => (i.place ? [i.place.destination.slug] : [])),
  ]);
  return unique([
    tags.routes,
    tags.index,
    ...routes.flatMap((r) => [
      tags.route(r.slug),
      tags.routePosts(r.slug),
      tags.creator(r.creator.handle),
      ...[...r.posts, ...r.comparedIn].map((p) => tags.post(p.slug)),
      ...(r.destination.listed ? [] : [tags.trips]),
    ]),
    ...(withCities ? cities : []).flatMap((c) => [tags.city(c), tags.places(c)]),
  ]);
}

/** A place shows on its city's pages, on its neighbours' pages, and on every route that stops there. */
export async function placeTags(id: string) {
  const place = await db.place.findUnique({ where: { id }, select: { destination: { select: { slug: true } } } });
  const city = place?.destination.slug;
  return [
    ...(city ? [tags.city(city), tags.places(city)] : []),
    ...(await routeTags({ items: { some: { placeId: id } } }, false)),
  ];
}

/** One stop shows on its route and on its place. Take these before a save too: it may move to another place. */
export async function stopTags(id: string) {
  const stop = await db.item.findUnique({
    where: { id },
    select: { place: { select: { destination: { select: { slug: true } } } } },
  });
  const city = stop?.place?.destination.slug;
  return [
    ...(city ? [tags.city(city), tags.places(city)] : []),
    ...(await routeTags({ items: { some: { id } } }, false)),
  ];
}

/** A creator's name and picture show wherever their routes do. */
export async function creatorTags(id: string) {
  const creator = await db.creator.findUnique({ where: { id }, select: { handle: true } });
  return [
    tags.creators,
    ...(creator ? [tags.creator(creator.handle)] : []),
    ...(await routeTags({ creatorId: id })),
  ];
}

/** A post shows on the blog, on its own page, on its city's page and on the routes it is about. */
export async function postTags(id: string) {
  const [post, live] = await Promise.all([
    db.post.findUnique({
      where: { id },
      select: {
        slug: true,
        destination: { select: { slug: true } },
        itinerary: { select: { slug: true } },
        otherItinerary: { select: { slug: true } },
      },
    }),
    db.post.count({ where: { published: true } }),
  ]);
  return {
    tags: [
      tags.posts,
      ...(post ? [tags.post(post.slug)] : []),
      ...(post?.destination ? [tags.cityPosts(post.destination.slug)] : []),
      ...[post?.itinerary, post?.otherItinerary].flatMap((r) => (r ? [tags.routePosts(r.slug)] : [])),
    ],
    /** The footer's Blog link is on every page, so it refreshes only when it appears or goes away. */
    blogLink: live >= POSTS_BEFORE_BLOG_LINK,
  };
}

export const unique = (list: string[]) => [...new Set(list)];
