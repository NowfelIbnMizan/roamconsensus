import { getDestination, getDestinationSlugs } from "@/lib/data";
import { rainyDayPicks } from "@/lib/indoor";
import { placeHref } from "@/lib/place";
import { getWeather } from "@/lib/weather";

/** Trip mode's live extras for one city: the weather and indoor backups for rainy days. */
export async function GET(request: Request) {
  const slug = new URL(request.url).searchParams.get("city") ?? "";
  // Only real cities are looked up, so made-up names can't each cost a database read.
  const known = (await getDestinationSlugs()).some((c) => c.slug === slug);
  const d = known ? await getDestination(slug) : null;
  if (!d) return Response.json({ error: "Unknown city" }, { status: 404 });
  const weather = d.center ? await getWeather(d.center.lat, d.center.lng) : null;
  // Same answer for everyone, so Vercel's CDN keeps it for half an hour: one function run per city, not per visit.
  return Response.json(
    {
      weather,
      rainyPicks: rainyDayPicks(d.consensus).map((p) => ({
        name: p.name,
        area: p.area,
        category: p.category,
        href: placeHref(d.slug, p.slug),
        cartItem: p.cartItem,
      })),
    },
    { headers: { "Cache-Control": "public, max-age=600, s-maxage=1800, stale-while-revalidate=3600" } },
  );
}
