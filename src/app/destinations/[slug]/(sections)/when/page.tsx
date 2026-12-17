import type { Metadata } from "next";
import { canonical, clip } from "@/lib/seo";
import { notFound } from "next/navigation";
import { Sun } from "lucide-react";
import { getDestination, getDestinationSlugs } from "@/lib/data";
import { LiveWeather } from "@/components/live-weather";
import { bestMonths, monthNames } from "@/lib/seasons";
import { MonthPicker } from "./month-picker";

export async function generateStaticParams() {
  return getDestinationSlugs();
}

export async function generateMetadata({ params }: PageProps<"/destinations/[slug]/when">): Promise<Metadata> {
  const d = await getDestination((await params).slug);
  if (!d) return {};
  // Put the answer in the search result itself: the months, and the month to avoid.
  const best = bestMonths(d.months);
  const wettest = d.months.filter((m) => m.rainMm != null).sort((a, b) => b.rainMm! - a.rainMm!)[0];
  const answer = [
    best && `Best months to visit ${d.name}: ${best}.`,
    wettest && `Wettest: ${monthNames[wettest.month - 1]} (${wettest.rainMm} mm of rain).`,
  ].filter(Boolean);
  return d
    ? {
        title: best ? `Best time to visit ${d.name}: ${best}` : `Best time to visit ${d.name}`,
        description: clip(
          `${answer.join(" ")} ${d.name} weather, rain and crowds month by month, so you can pick your dates before you plan the route.`.trim(),
        ),
        ...canonical(`/destinations/${d.slug}/when`),
      }
    : {};
}

export default async function WhenPage({ params }: PageProps<"/destinations/[slug]/when">) {
  const d = await getDestination((await params).slug);
  if (!d) notFound();
  const card = d.center && <LiveWeather slug={d.slug} name={d.name} />;
  if (d.months.length === 0)
    return (
      <>
        {card}
        <p className="text-muted">Month-by-month info for {d.name} is coming soon.</p>
      </>
    );

  const best = bestMonths(d.months);

  return (
    <>
      {card}
      <h2 className="text-xl font-semibold">Best time to visit {d.name}</h2>
      {best && (
        <p className="mt-1 flex items-center gap-2 text-muted">
          <Sun className="size-4 text-accent" aria-hidden /> Best months:{" "}
          <strong className="text-foreground">{best}</strong>
        </p>
      )}

      <MonthPicker months={d.months} name={d.name} slug={d.slug} />

      <p className="mt-4 text-xs text-muted">
        Typical averages, not a forecast.
        {d.climateSourceUrl && (
          <>
            {" "}
            Weather:{" "}
            <a href={d.climateSourceUrl} target="_blank" rel="noopener noreferrer" className="underline">
              {new URL(d.climateSourceUrl).hostname.replace(/^www\./, "")}
            </a>
            .
          </>
        )}
      </p>
    </>
  );
}
