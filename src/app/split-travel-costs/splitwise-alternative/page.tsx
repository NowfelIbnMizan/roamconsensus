import type { Metadata } from "next";
import Link from "next/link";
import { Check, Minus } from "lucide-react";
import { FaqList } from "@/components/faq-list";
import type { Faq } from "@/lib/faq";
import { breadcrumbJsonLd, canonical, ldJson } from "@/lib/seo";
import { QuickSplit } from "../quick-split";

export const metadata: Metadata = {
  ...canonical("/split-travel-costs/splitwise-alternative"),
  title: "Free Splitwise alternative for trips: no app, no sign-up",
  description:
    "Looking for a Splitwise alternative for a group trip? Split costs in your browser: no app, no account, no ads, any currency, and one link for the whole group. Free.",
};

// Only what this tool does. We don't describe other apps' plans or prices: they change, and they're theirs to state.
const rows: [string, boolean][] = [
  ["Works in the browser, no app to install", true],
  ["No account for anyone, unless you want sync", true],
  ["No ads, no paid plan", true],
  ["Costs in any currency, settled in yours at today's rate", true],
  ["Fewest payments to settle up", true],
  ["Share one link with the whole group", true],
  ["Uneven splits (only some people pay for a cost)", true],
  ["Sits next to your trip plan and creator routes", true],
  ["Recurring household bills and reminders", false],
  ["Paying each other inside the app", false],
];

const faq: Faq[] = [
  {
    q: "Is this a good Splitwise alternative for travel?",
    a: "Yes, for trips. It does the core job, who paid what and who owes whom, with no app, no account and no ads, and it handles costs in any currency. For ongoing bills with housemates, an app built for that may suit you better.",
  },
  {
    q: "Is it really free?",
    a: "Yes. There is no paid plan and no daily limit on how many costs you add.",
  },
  {
    q: "Do my friends need to download anything?",
    a: "No. Send them the share link and the split opens in their browser. If you want everyone adding costs from their own phone, start a group trip: one person signs in with Google and friends join by link.",
  },
  {
    q: "Where is my data kept?",
    a: "The quick split stays on your device. The share link carries the split itself, after the # in the address, which browsers don't send to our server. Group trips are saved to your account.",
  },
];

export default function SplitwiseAlternativePage() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={ldJson(
          breadcrumbJsonLd([
            ["Home", "/"],
            ["Split travel costs", "/split-travel-costs"],
            ["Splitwise alternative", "/split-travel-costs/splitwise-alternative"],
          ]),
        )}
      />
      <p className="eyebrow">
        <Link href="/split-travel-costs">Split costs</Link>
      </p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight text-balance sm:text-5xl">
        A free Splitwise alternative for trips
      </h1>
      <p className="mt-3 max-w-2xl text-lg text-muted">
        Split costs with friends in your browser: no app, no account, no ads. Log who paid what in any currency and see
        the fewest payments to settle up. Share one link with the group.
      </p>
      <a
        href="#try"
        className="mt-6 inline-flex items-center gap-2 rounded-full bg-foreground px-5 py-2.5 font-medium text-background"
      >
        Start splitting now
      </a>

      <section className="mt-12">
        <h2 className="text-xl font-semibold">What you get</h2>
        <ul className="mt-4 grid max-w-2xl gap-2">
          {rows.map(([text, yes]) => (
            <li key={text} className="flex items-start gap-3 rounded-xl border border-line px-4 py-2.5 text-sm">
              {yes ? (
                <Check className="mt-0.5 size-4 shrink-0 text-accent" aria-label="Yes" />
              ) : (
                <Minus className="mt-0.5 size-4 shrink-0 text-muted" aria-label="No" />
              )}
              <span className={yes ? "" : "text-muted"}>{text}</span>
            </li>
          ))}
        </ul>
        <p className="fine-print mt-3">
          Splitwise is a trademark of its owner. Creatour isn&apos;t affiliated with it. Check their site for their own
          features and prices.
        </p>
      </section>

      <QuickSplit />

      <FaqList title="Questions" faq={faq} />

      <p className="mt-10 text-sm text-muted">
        More on how it works:{" "}
        <Link href="/split-travel-costs" className="underline">
          Split travel costs with friends
        </Link>
      </p>
    </>
  );
}
