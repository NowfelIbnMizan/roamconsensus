import { placeHref } from "@/lib/place";

/** The stop's place page, when its city has pages (a multi-city trip's stop in a small town has none). */
export const stopHref = (i: { placeSlug: string | null; city: { slug: string; listed: boolean } }) =>
  i.placeSlug && i.city.listed ? placeHref(i.city.slug, i.placeSlug) : undefined;
