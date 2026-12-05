"use client";

import { useEffect, useState } from "react";
import { WeatherCard } from "@/components/weather-card";
import type { Weather } from "@/lib/weather";

type Today = { weather: Weather | null; rainyPicks: { name: string; href: string }[] };

/**
 * The weather box, fetched after the page loads. Weather changes every hour; if the city page showed it from the
 * server, Vercel would rebuild (and store) every city page each hour, which uses up the ISR write quota.
 */
export function LiveWeather({ slug, name }: { slug: string; name: string }) {
  const [data, setData] = useState<Today | null>(null);
  useEffect(() => {
    let live = true;
    fetch(`/api/today?city=${encodeURIComponent(slug)}`)
      .then((r) => (r.ok ? (r.json() as Promise<Today>) : null))
      .then((d) => live && setData(d))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [slug]);
  if (!data?.weather) return null;
  return <WeatherCard name={name} weather={data.weather} rainyPicks={data.rainyPicks.slice(0, 4)} />;
}
