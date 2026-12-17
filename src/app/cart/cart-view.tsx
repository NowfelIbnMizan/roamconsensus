"use client";

import { bookLabel } from "@/lib/book-label";
import { Luggage, Search } from "lucide-react";
import Link from "next/link";
import { StopNote } from "@/components/stop-note";
import { Thumb } from "@/components/thumb";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  CalendarPlus,
  ClipboardCopy,
  Download,
  ExternalLink,
  Map as MapIcon,
  Minus,
  MoreHorizontal,
  Navigation,
  Plus,
  Printer,
  Share2,
  Trash2,
} from "lucide-react";
import { AllocationBar } from "@/components/allocation-bar";
import { lineTotal, useCart, useCartHydrated } from "@/lib/cart-store";
import { groupByVendor, toIcs, toNotionMarkdown, toText } from "@/lib/cart-export";
import { VendorBadge } from "@/components/vendor-badge";
import { categoryName } from "@/lib/format";
import { encodeTrip, shortCode } from "@/lib/share";
import { track } from "@/lib/track";
import { EmailSignup } from "@/components/email-signup";
import { TripMap } from "@/components/trip-map";
import { DayPlan, planLength, planMap } from "@/components/day-plan";
import { useMoney } from "@/components/money";
import { PackingList } from "@/components/packing-list";
import { StopDetails } from "@/components/stop-details";
import type { ItemCategory } from "@/generated/prisma/enums";

export function CartView({ canEmail = false }: { canEmail?: boolean }) {
  const hydrated = useCartHydrated();
  const {
    items,
    budgetCents,
    tripDays,
    startDate,
    refresh,
    remove,
    setQuantity,
    setBudget,
    clear,
    setDay,
    move,
    place,
    setTripDays,
    setStartDate,
  } = useCart();
  const { money, price, code, toLocal, fromLocal } = useMoney();
  const [copied, setCopied] = useState(false);
  const [shared, setShared] = useState(false);
  const [view, setView] = useState<"plan" | "book">("plan");
  const refreshed = useRef(false);

  // Funnel: a plan with a few stops is the point where browsing became planning.
  useEffect(() => {
    if (hydrated && items.length >= 3) track("plan-ready", { once: true });
  }, [hydrated, items.length]);

  // Once per visit, pull current prices and links for what was saved earlier.
  useEffect(() => {
    if (!hydrated || refreshed.current) return;
    refreshed.current = true;
    const saved = useCart.getState().items;
    if (saved.length === 0) return;
    fetch("/api/cart/refresh", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        items: saved.map((i) => ({
          id: i.id,
          name: i.name,
          slug: i.itinerary.slug,
        })),
      }),
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((fresh) => fresh && refresh(fresh))
      .catch(() => {});
  }, [hydrated, refresh]);

  const days = planLength(items, tripDays);
  const { stops, groups } = useMemo(() => planMap(items, days), [items, days]);

  if (!hydrated) return <p className="text-muted">Loading your trip…</p>;

  if (items.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-line p-10 text-center">
        <Luggage className="mx-auto mb-3 size-10 text-muted" strokeWidth={1.25} aria-hidden />
        <p className="font-medium">Nothing in your trip yet.</p>
        <p className="mt-1 text-sm text-muted">Start with a creator&apos;s route, or tap + on any place you like.</p>
        <div className="mt-5 flex flex-wrap items-center justify-center gap-x-4 gap-y-3">
          <Link
            href="/itineraries"
            className="inline-flex items-center gap-2 rounded-full bg-foreground px-5 py-2.5 text-sm font-medium text-background"
          >
            <Search className="size-4" aria-hidden /> Find a route
          </Link>
          <Link href="/#destinations" className="text-sm font-medium text-accent underline">
            Browse cities
          </Link>
        </div>
      </div>
    );
  }

  const totalCents = items.reduce((s, i) => s + lineTotal(i), 0);
  const byCategory = new Map<ItemCategory, number>();
  for (const i of items) byCategory.set(i.category, (byCategory.get(i.category) ?? 0) + lineTotal(i));
  const allocation = [...byCategory]
    .map(([category, cents]) => ({
      category,
      pct: totalCents ? (cents / totalCents) * 100 : 0,
    }))
    .filter((a) => a.pct > 0)
    .sort((a, b) => b.pct - a.pct);
  const unpriced = items.filter((i) => i.priceCents === null).length;
  // Hotel nights the total actually pays for, so a one-night total on a week-long trip doesn't read as the trip cost.
  const nights = items
    .filter((i) => i.category === "STAY" && i.priceCents !== null)
    .reduce((n, i) => n + (i.unit === "night" || !i.unit ? i.quantity : 0), 0);
  const remaining = budgetCents === null ? null : budgetCents - totalCents;

  function save(text: string, type: string, name: string) {
    const url = URL.createObjectURL(new Blob([text], { type }));
    const a = Object.assign(document.createElement("a"), {
      href: url,
      download: name,
    });
    a.click();
    URL.revokeObjectURL(url);
  }
  const download = () => {
    track("trip-exported");
    save(toText(items), "text/plain", "trip-checklist.txt");
  };
  const planned = items.filter((i) => i.day && i.day <= days).length;
  const calendar = () => {
    if (!startDate) return;
    track("trip-exported");
    save(toIcs(items, startDate, days, location.origin), "text/calendar", "creatour-trip.ics");
  };

  async function share() {
    track("trip-shared");
    const t = encodeTrip(items, days);
    const code = await shortCode(t);
    const url = `${location.origin}/t/${code}`;
    // Saved in the background: waiting on the network first can cost the tap that lets a page share or copy.
    void fetch("/api/share", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ t }),
      keepalive: true,
    }).catch(() => {});
    if (navigator.share && matchMedia("(pointer: coarse)").matches) {
      await navigator.share({ title: "My trip plan", url }).catch(() => {});
      return;
    }
    // Some in-app browsers refuse clipboard access; show the link to copy by hand instead of doing nothing.
    const copied = await navigator.clipboard?.writeText(url).then(
      () => true,
      () => false,
    );
    if (!copied) return void prompt("Copy this link to share your trip:", url);
    setShared(true);
    setTimeout(() => setShared(false), 2500);
  }

  async function copyNotion() {
    track("trip-exported");
    await navigator.clipboard.writeText(toNotionMarkdown(items));
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    // On wide screens the map takes the right column and stays in view; everything else stacks on the left. The last row
    // takes any spare height so short carts don't spread out.
    <div className="space-y-6 lg:grid lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:grid-rows-[auto_auto_1fr] lg:items-start lg:gap-x-8 lg:gap-y-6 lg:space-y-0">
      {/* The trip in one card: total, length, budget, and every tool behind ⋯ instead of a sidebar of boxes. */}
      <section className="rounded-2xl border border-line bg-card p-4 sm:p-5 lg:col-start-1">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
          <div>
            {unpriced > 0 && <p className="text-xs font-medium text-muted">Known costs so far</p>}
            <p className="text-3xl font-semibold tabular-nums">
              {money(totalCents)}
              {unpriced > 0 && "+"}
            </p>
            <p className="text-sm text-muted">
              {days} day{days > 1 && "s"} · {items.length} stop
              {items.length > 1 && "s"}
              {unpriced > 0 && ` · ${unpriced} not priced yet`}
              {days > 1 &&
                (nights >= days - 1 ? " · all hotel nights included" : ` · ${nights} of ${days - 1} hotel nights included`)}
            </p>
            <p className="text-xs text-muted">Estimate per person from creators&apos; and listed prices. No flights.</p>
            <Link href="/split-travel-costs" className="mt-1 inline-block text-xs underline">
              Going with friends? Split costs as you go
            </Link>
          </div>
          <div className="ml-auto flex flex-wrap items-center gap-2">
            <Link
              href="/today"
              className="inline-flex items-center gap-1.5 rounded-full bg-foreground px-3.5 py-2 text-sm font-medium text-background"
            >
              <Navigation className="size-4" aria-hidden /> Trip mode
            </Link>
            <button
              type="button"
              onClick={share}
              className="inline-flex items-center gap-1.5 rounded-full bg-accent px-3.5 py-2 text-sm font-medium text-background"
            >
              <Share2 className="size-4" aria-hidden /> {shared ? "Link copied" : "Share trip"}
            </button>
            <StopDetails
              label="More trip tools"
              className="flex size-9 items-center justify-center rounded-full border border-line hover:border-accent"
              row={<MoreHorizontal className="size-4" aria-hidden />}
            >
              <p className="pr-8 font-display text-xl font-semibold">More trip tools</p>
              <label className="mt-4 block text-sm text-muted" htmlFor="budget">
                Your budget ({code})
              </label>
              <BudgetInput cents={budgetCents} toLocal={toLocal} fromLocal={fromLocal} onChange={setBudget} />
              <div className="mt-4 grid gap-2">
                <Link
                  href="/cart/print"
                  onClick={() => track("trip-exported")}
                  className="inline-flex items-center justify-center gap-2 rounded-full border border-line px-4 py-2 text-sm hover:border-accent"
                >
                  <Printer className="size-4" aria-hidden /> Print or save as PDF
                </Link>
                <button
                  type="button"
                  onClick={copyNotion}
                  className="inline-flex items-center justify-center gap-2 rounded-full border border-line px-4 py-2 text-sm hover:border-accent"
                >
                  <ClipboardCopy className="size-4" aria-hidden /> {copied ? "Copied" : "Copy checklist for Notion"}
                </button>
                <button
                  type="button"
                  onClick={download}
                  className="inline-flex items-center justify-center gap-2 rounded-full border border-line px-4 py-2 text-sm hover:border-accent"
                >
                  <Download className="size-4" aria-hidden /> Download .txt checklist
                </button>
              </div>
              {canEmail && (
                <div className="mt-4 border-t border-line pt-4">
                  <EmailSignup
                    tripPath={`/trip?t=${encodeTrip(items, days)}`}
                    label="Email this trip to yourself, to open on your phone later"
                    button="Email me"
                  />
                </div>
              )}
            </StopDetails>
          </div>
        </div>
        {remaining !== null && (
          <div className="mt-4 flex items-center gap-3 text-sm">
            <div className="h-2 flex-1 overflow-hidden rounded-full bg-line">
              <div
                className={remaining < 0 ? "h-full bg-rose-500" : "h-full bg-accent"}
                style={{
                  width: `${Math.min(100, budgetCents ? (totalCents / budgetCents) * 100 : 100)}%`,
                }}
              />
            </div>
            <span className={`tabular-nums ${remaining < 0 ? "text-rose-600" : "text-muted"}`}>
              {remaining < 0 ? `${money(-remaining)} over budget` : `${money(remaining)} left`}
            </span>
          </div>
        )}
        <div className="mt-4">
          <AllocationBar allocation={allocation} />
        </div>
        {/* Calendar and Clear stay in plain sight: travellers look for both, and a menu hid them. */}
        <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-line pt-4">
          <label className="inline-flex items-center gap-2 text-sm">
            <span className="text-muted">Trip starts</span>
            <input
              id="trip-start"
              type="date"
              value={startDate ?? ""}
              onChange={(e) => setStartDate(e.target.value || null)}
              className="rounded-lg border border-line bg-background px-2.5 py-1.5"
            />
          </label>
          <button
            type="button"
            onClick={calendar}
            disabled={!startDate || planned === 0}
            title={
              !startDate
                ? "Pick a start date first"
                : planned === 0
                  ? "Put stops on days first"
                  : `${planned} planned stops as all-day events. Opens in Google, Apple or Outlook calendar.`
            }
            className="inline-flex items-center gap-1.5 rounded-full border border-line px-3.5 py-2 text-sm hover:border-accent disabled:opacity-50"
          >
            <CalendarPlus className="size-4" aria-hidden /> Add to calendar
          </button>
          <button
            type="button"
            onClick={() => confirm("Clear your whole trip plan? This can't be undone.") && clear()}
            className="ml-auto inline-flex items-center gap-1.5 px-1 py-2 text-sm text-muted hover:text-rose-600"
          >
            <Trash2 className="size-4" aria-hidden /> Clear trip
          </button>
          {!startDate && <p className="w-full text-xs text-muted">Pick a start date to add the plan to your calendar.</p>}
        </div>
      </section>

      {stops.length > 0 && (
        <section className="lg:sticky lg:top-4 lg:col-start-2 lg:row-span-3 lg:row-start-1">
          <h2 className="mb-3 flex items-center gap-2 text-lg font-semibold">
            <MapIcon className="size-5 text-accent" aria-hidden /> Your trip on the map
          </h2>
          <TripMap stops={stops} groups={groups} connect className="h-64 sm:h-80 lg:h-[calc(100vh-11rem)]" />
        </section>
      )}

      <div className="flex rounded-full border border-line bg-card p-1 text-sm w-fit lg:col-start-1" role="tablist">
        {(
          [
            ["plan", "Day by day"],
            ["book", "By booking site"],
          ] as const
        ).map(([v, label]) => (
          <button
            key={v}
            type="button"
            role="tab"
            aria-selected={view === v}
            onClick={() => setView(v)}
            className={`rounded-full px-3 py-1 ${view === v ? "bg-foreground font-medium text-background" : "text-muted"}`}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="space-y-6 lg:col-start-1">
        {view === "plan" ? (
          <DayPlan items={items} days={days} edit={{ setDay, move, place, remove, setTripDays }} />
        ) : (
          groupByVendor(items).map((group) => (
            <section key={group.vendor} className="rounded-2xl border border-line bg-card">
              <header className="flex items-center justify-between border-b border-line px-4 py-3">
                <h2>
                  <VendorBadge name={group.vendor} bookable={group.items[0].vendor !== null} />
                </h2>
                <span className="text-sm tabular-nums text-muted">
                  {group.items.some((i) => i.priceCents !== null) ? money(group.totalCents) : "Price not listed"}
                </span>
              </header>
              <ul className="divide-y divide-line">
                {group.items.map((item) => (
                  <li key={item.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 p-4">
                    <div className="flex min-w-0 basis-full gap-3 sm:basis-auto sm:flex-1">
                      <Thumb url={item.photoUrl} alt={item.name} category={item.category} className="size-14 rounded-xl sm:size-16" />
                      <div className="min-w-0 flex-1">
                        <p className="font-medium">{item.name}</p>
                        <p className="text-xs text-muted">
                          {categoryName[item.category]} · from{" "}
                          <Link href={`/itineraries/${item.itinerary.slug}`} className="underline">
                            {item.itinerary.title}
                          </Link>
                          {item.couponCode && (
                            <span className="ml-2 rounded border border-dashed border-accent px-1 font-mono text-accent">
                              {item.couponCode}
                            </span>
                          )}
                        </p>
                        <StopNote id={item.id} note={item.note} />
                      </div>
                    </div>
                    <div className="mr-auto flex items-center gap-1 sm:mr-0" aria-label={`Quantity for ${item.name}`}>
                      <button
                        type="button"
                        onClick={() => setQuantity(item.id, item.quantity - 1)}
                        disabled={item.quantity <= 1}
                        aria-label="Decrease"
                        className="flex size-7 items-center justify-center rounded-full border border-line disabled:opacity-40"
                      >
                        <Minus className="size-3" aria-hidden />
                      </button>
                      <span className="w-16 text-center text-sm tabular-nums">
                        {item.quantity} {item.unit ? `${item.unit}${item.quantity > 1 ? "s" : ""}` : ""}
                      </span>
                      <button
                        type="button"
                        onClick={() => setQuantity(item.id, item.quantity + 1)}
                        aria-label="Increase"
                        className="flex size-7 items-center justify-center rounded-full border border-line"
                      >
                        <Plus className="size-3" aria-hidden />
                      </button>
                    </div>
                    {item.priceCents === null ? (
                      <span className="max-w-40 rounded-full bg-amber-500/15 px-2 py-0.5 text-right text-xs text-amber-700 dark:text-amber-300">
                        {item.priceNote ?? "Price not listed"}
                      </span>
                    ) : (
                      <span className="min-w-16 max-w-40 text-right text-sm tabular-nums">{price(item)}</span>
                    )}
                    <div className="flex items-center gap-2">
                      {item.bookUrl ? (
                        <a
                          href={item.bookUrl}
                          target="_blank"
                          rel="sponsored noopener noreferrer"
                          className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-3 py-1 text-xs font-medium text-emerald-700 hover:bg-emerald-500/25 dark:text-emerald-300"
                        >
                          {bookLabel(item.bookUrl!, item.vendor)}{" "}
                          <ExternalLink className="size-3" aria-hidden />
                        </a>
                      ) : (
                        item.website && (
                          <a
                            href={item.website}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 rounded-full border border-line px-3 py-1 text-xs text-muted hover:text-foreground"
                          >
                            Website <ExternalLink className="size-3" aria-hidden />
                          </a>
                        )
                      )}
                      <button
                        type="button"
                        onClick={() => remove(item.id)}
                        aria-label={`Remove ${item.name}`}
                        className="text-muted hover:text-rose-600"
                      >
                        <Trash2 className="size-4" aria-hidden />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          ))
        )}
        <AddMore cities={[...new Map(items.flatMap((i) => (i.destination ? [[i.destination.slug, i.destination.name] as const] : []))).entries()]} />
        <PackingList items={items} />
      </div>
    </div>
  );
}

/**
 * The budget box. What the traveller types stays on screen as typed while they type: the budget is kept in US cents,
 * and turning each keystroke into dollars and back rounded small rupiah or dong amounts to 0, so nothing could be typed.
 */
function BudgetInput({
  cents,
  toLocal,
  fromLocal,
  onChange,
}: {
  cents: number | null;
  toLocal: (usdCents: number) => number;
  fromLocal: (amount: number) => number;
  onChange: (cents: number | null) => void;
}) {
  const [typed, setTyped] = useState<string | null>(null);
  return (
    <input
      id="budget"
      type="number"
      min={0}
      inputMode="numeric"
      placeholder="e.g. 1500"
      value={typed ?? (cents === null ? "" : String(Math.round(toLocal(cents))))}
      onChange={(e) => {
        const amount = Number(e.target.value);
        setTyped(e.target.value);
        onChange(e.target.value === "" || !(amount >= 0) ? null : fromLocal(amount));
      }}
      onBlur={() => setTyped(null)}
      className="mt-1 w-full rounded-lg border border-line bg-background px-3 py-2"
    />
  );
}

/** The way back out to add more, so the trip plan is never a dead end. */
function AddMore({ cities }: { cities: (readonly [string, string])[] }) {
  return (
    <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-dashed border-line-strong p-4">
      <span className="mr-1 text-sm font-medium">Add more:</span>
      {cities.map(([slug, name]) => (
        <Link
          key={slug}
          href={`/destinations/${slug}`}
          className="inline-flex items-center gap-1.5 rounded-full border border-line bg-card px-3 py-1.5 text-sm hover:border-accent"
        >
          <Plus className="size-3.5" aria-hidden /> Places in {name}
        </Link>
      ))}
      <Link
        href="/itineraries"
        className="inline-flex items-center gap-1.5 rounded-full border border-line bg-card px-3 py-1.5 text-sm hover:border-accent"
      >
        <Search className="size-3.5" aria-hidden /> Another route
      </Link>
    </div>
  );
}
