"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { AddItemButton } from "@/components/add-to-cart";
import { AgreePill } from "@/components/agree-pill";
import { FavouriteButton } from "@/components/favourite-button";
import { PlaceHover } from "@/components/place-hover";
import type { getDestination } from "@/lib/data";
import { categoryName } from "@/lib/format";
import { categoryHex } from "@/lib/map";
import { placeHref } from "@/lib/place";
import { FromPrice } from "./place-mini-card";
import { PlaceMiniCard } from "./place-profile";

type Place = NonNullable<Awaited<ReturnType<typeof getDestination>>>["consensus"][number];

/**
 * One place in the grid. Drawn from plain data in the browser as well as on the server: sent as ready-made markup, each
 * card was in the page twice, and Bali's full list passed 1 MB.
 */
export function PlaceCard({
  p,
  pin,
  city,
  creatorCount,
  limit,
  children,
}: {
  p: Pick<
    Place,
    "slug" | "name" | "category" | "area" | "blurb" | "tip" | "fromPrice" | "creators" | "skippedBy" | "cartItem"
  >;
  /** Its number on the map, or null without a pin. */
  pin: number | null;
  city: { slug: string; name: string };
  creatorCount: number;
  /** The city page's two-column grid; the full list shows one row per place on phones. */
  limit: boolean;
  /** The photo, found on the server. */
  children: ReactNode;
}) {
  return (
    <li
      data-cat={p.category}
      className={`cv-row flex ${limit ? "flex-col" : "items-start gap-3 sm:flex-col sm:gap-0"}`}
      style={{ containIntrinsicSize: `auto ${limit ? 300 : 110}px` }}
    >
      <div className={`relative ${limit ? "" : "w-28 shrink-0 sm:w-auto sm:self-stretch"}`}>
        <PlaceHover
          href={placeHref(city.slug, p.slug)}
          name={p.name}
          card={<PlaceMiniCard p={p} destination={city.slug} creatorCount={creatorCount} />}
        >
          {children}
        </PlaceHover>
        {pin !== null && (
          <span
            className="pointer-events-none absolute top-2 left-2 z-[3] inline-flex size-6 items-center justify-center rounded-full text-xs font-semibold text-white ring-2 ring-white/80"
            style={{ background: categoryHex[p.category] }}
            title="Pin number on the map"
          >
            {pin}
          </span>
        )}
        <div className="absolute top-1.5 right-1.5 z-[3] flex items-center rounded-full bg-card/90 px-1 backdrop-blur">
          <FavouriteButton destination={city.slug} place={p.slug} name={p.name} />
          {p.cartItem && <AddItemButton item={p.cartItem} />}
        </div>
      </div>
      <div className="min-w-0 flex-1">
        <p className={`eyebrow truncate ${limit ? "mt-2.5" : "sm:mt-2.5"}`}>{p.area ?? categoryName[p.category]}</p>
        <Link
          href={placeHref(city.slug, p.slug)}
          className="mt-0.5 block font-semibold leading-snug hover:text-accent hover:underline"
        >
          {p.name}
        </Link>
        {p.fromPrice && (
          <p className="mt-0.5 text-sm text-muted tabular-nums">
            <FromPrice p={p.fromPrice} />
          </p>
        )}
        <AgreePill className="mt-1" creators={p.creators} total={creatorCount} skippedBy={p.skippedBy} lazy />
      </div>
    </li>
  );
}
