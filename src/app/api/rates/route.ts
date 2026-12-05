import { connection } from "next/server";
import { fetchRates } from "@/lib/rates";

/** Today's exchange rates for the currency picker. Vercel's CDN keeps the answer for a day: one run a day, not per visit. */
export async function GET() {
  await connection();
  const { rates, live } = await fetchRates();
  // Without live rates the page keeps the ones it was built with (better than the fixed fallback).
  if (!live) return Response.json({ error: "Rates unavailable" }, { status: 503, headers: { "Cache-Control": "no-store" } });
  return Response.json(rates, {
    headers: { "Cache-Control": "public, max-age=3600, s-maxage=86400, stale-while-revalidate=86400" },
  });
}
