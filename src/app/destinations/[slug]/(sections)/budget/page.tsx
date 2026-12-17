import type { Metadata } from "next";
import Link from "next/link";
import { canonical, clip } from "@/lib/seo";
import { notFound } from "next/navigation";
import { getDestination, getDestinationSlugs, getStays } from "@/lib/data";
import { costGuideOf, soloPerDay, STYLES } from "@/lib/costs";
import { BudgetCalculator } from "./budget-calculator";

export async function generateStaticParams() {
  return getDestinationSlugs();
}

export async function generateMetadata({ params }: PageProps<"/destinations/[slug]/budget">): Promise<Metadata> {
  const d = await getDestination((await params).slug);
  if (!d) return {};
  // Put the answer in the search result: what a day costs at each style, for one person.
  const g = costGuideOf(d);
  // A guide saved with a style missing just leaves that style out of the snippet.
  const day = g
    ? STYLES.filter((st) => g.styles[st.key]).map((st) => ({ label: st.label, usd: soloPerDay(g.styles[st.key]) }))
    : [];
  return {
    title: day.length > 1 ? `${d.name} trip cost: $${day[0].usd}–$${day.at(-1)!.usd} a day` : `${d.name} trip budget calculator`,
    description: day.length
      ? clip(
          `How much a trip to ${d.name} costs per day for one person: ${day.map((x) => `${x.label.toLowerCase()} about $${x.usd}`).join(", ")}, with stays, food, transport and sights. Set your days and people to see your total.`,
        )
      : `How much a trip to ${d.name} costs per day, for backpackers, mid-range and luxury travellers: stays, food, transport and sights.`,
    ...canonical(`/destinations/${d.slug}/budget`),
  };
}

export default async function BudgetPage({ params }: PageProps<"/destinations/[slug]/budget">) {
  const { slug } = await params;
  const [d, stays] = await Promise.all([getDestination(slug), getStays(slug)]);
  if (!d) notFound();
  const guide = costGuideOf(d);
  if (!guide) return <p className="text-muted">A budget calculator for {d.name} is coming soon.</p>;

  return (
    <>
      <h2 className="text-xl font-semibold">How much does {d.name} cost?</h2>
      <p className="mt-1 text-sm text-muted">Set your days and people, then compare travel styles.</p>
      <BudgetCalculator guide={guide} stays={stays} place={d.name} />
      <p className="mt-6 text-sm text-muted">
        Going with friends?{" "}
        <Link href="/split-travel-costs" className="underline">
          Split the costs as you go
        </Link>
        : who paid what, in any currency.
      </p>
    </>
  );
}
