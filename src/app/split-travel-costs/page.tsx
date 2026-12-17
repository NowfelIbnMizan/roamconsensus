import type { Metadata } from "next";
import { breadcrumbJsonLd, canonical, ldJson } from "@/lib/seo";
import { siteUrl } from "@/lib/email";
import Link from "next/link";
import { ArrowRight, Coins, PiggyBank, Receipt, Scale, UserPlus, Users } from "lucide-react";
import { FaqList } from "@/components/faq-list";
import { QuickSplit } from "./quick-split";
import type { Faq } from "@/lib/faq";

export const metadata: Metadata = {
  ...canonical("/split-travel-costs"),
  title: "Split costs calculator for trips: free, no sign-up",
  description:
    "Free split costs calculator for group trips: add names, log who paid what in any currency, see who owes whom in the fewest payments. No app, no account: share one link.",
};

const steps = [
  { icon: Users, title: "Add who's going", text: "Type each friend's name. No accounts, no app to install." },
  { icon: UserPlus, title: "Share one link", text: "Everyone opens the same split. Or start a group trip to sync phones." },
  { icon: Receipt, title: "Log costs as you go", text: "Who paid, how much, and who it's split between." },
];

const features = [
  { icon: Coins, title: "Any currency", text: "Pay in baht, yen or rupiah. Balances show in your own currency." },
  { icon: Scale, title: "Fewest payments", text: "Settle up in as few transfers as possible, then tap Mark paid." },
  { icon: UserPlus, title: "No sign-up", text: "Start splitting in seconds. Sign in only if you want it synced." },
  { icon: PiggyBank, title: "Budget vs spent", text: "Set a shared budget and watch the bar fill as costs come in." },
];

// An illustration of the settle-up view; the names and amounts are made up.
const example = [
  { from: "Sam", to: "Maya", amount: "$84" },
  { from: "Leo", to: "Maya", amount: "$31" },
];

const faq: Faq[] = [
  {
    q: "How do you split travel costs fairly with friends?",
    a: "Log each cost with who paid and who it's for, then add up what each person paid minus their share. Whoever is down pays whoever is up. This page does the sums for you and finds the fewest payments to settle everyone.",
  },
  {
    q: "What if one person pays for everything?",
    a: "Log each cost as paid by them and split between everyone who joined in. The settle-up list then shows how much each friend owes them, in one payment each.",
  },
  {
    q: "Can I split a cost between only some of the group?",
    a: "Yes. When you add a cost, tick only the people it was for, for example the three who went diving. The others aren't charged for it.",
  },
  {
    q: "Is it free?",
    a: "Yes. Splitting costs is part of group trips on Creatour, which is free. There is no paid plan.",
  },
  {
    q: "Does everyone need an account?",
    a: "No. The quick split on this page needs no account at all: it's saved on your device and in a share link. If you'd rather everyone adds costs from their own phone, one person starts a group trip with Google and friends join with the invite link or as guests.",
  },
  {
    q: "Can we pay in different currencies?",
    a: "Yes. Log each cost in the currency you paid in. Balances and the settle-up list convert to your own currency at today's rate.",
  },
  {
    q: "Does money move through Creatour?",
    a: "No. Creatour only keeps the tally. You pay each other back however you like, then tap Mark paid so the balances update.",
  },
  {
    q: "How is the settle-up worked out?",
    a: "Each person's balance is what they paid minus their share. The biggest debt is matched with the biggest credit, and so on, which keeps the number of payments low.",
  },
  {
    q: "Can I split a cost unevenly?",
    a: "Yes. Tick who it's split between, or switch on different amounts each and type each person's part. The form checks the parts add up.",
  },
];

const appJsonLd = {
  "@context": "https://schema.org",
  "@type": "WebApplication",
  name: "Creatour split costs calculator",
  url: `${siteUrl()}/split-travel-costs`,
  applicationCategory: "FinanceApplication",
  operatingSystem: "Any (in the browser)",
  description:
    "Split travel costs with friends: log who paid what in any currency and see the fewest payments to settle up. No sign-up.",
  offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
  featureList: [
    "No sign-up needed",
    "Any currency, converted at today's rate",
    "Fewest payments to settle up",
    "Share one link with the group",
    "Uneven splits",
  ],
};

export default function SplitCostsPage() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={ldJson(appJsonLd)} />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={ldJson(breadcrumbJsonLd([["Home", "/"], ["Split travel costs", "/split-travel-costs"]]))}
      />
      <section className="grid items-center gap-8 lg:grid-cols-[1.1fr_1fr]">
        <div>
          <p className="eyebrow">Group trips</p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight text-balance sm:text-5xl">
            Split travel costs calculator
          </h1>
          <p className="mt-3 max-w-xl text-lg text-muted">
            For trips with friends. Who paid what, in any currency, and the fewest payments to settle up. Free, in your browser. Friends don&apos;t
            need to sign up.
          </p>
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <a
              href="#try"
              className="inline-flex items-center gap-2 rounded-full bg-foreground px-5 py-2.5 font-medium text-background"
            >
              Split costs now <ArrowRight className="size-4" aria-hidden />
            </a>
            <Link href="/my-trips#groups" className="text-sm underline">
              Or start a group trip
            </Link>
          </div>
        </div>

        <figure className="rounded-2xl border border-line bg-card p-4 shadow-sm sm:p-5" aria-label="Example settle-up">
          <p className="flex items-center gap-2 font-semibold">
            <Receipt className="size-4 text-accent" aria-hidden /> Split costs
          </p>
          <p className="mt-3 text-sm">
            <b>$1,240</b> spent of $1,500
          </p>
          <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-line" aria-hidden>
            <div className="h-full w-[83%] rounded-full bg-accent" />
          </div>
          <p className="mt-4 text-lg font-semibold">You&apos;re owed $115</p>
          <ul className="mt-2 grid gap-2">
            {example.map((t) => (
              <li key={t.from} className="flex items-center gap-2 rounded-xl border border-line px-3 py-2 text-sm">
                <span className="font-medium">{t.from}</span>
                {t.from === "Leo" && <span className="text-xs text-muted">(guest)</span>}
                <ArrowRight className="size-4 text-muted" aria-hidden />
                <span className="font-medium">{t.to === "Maya" ? "You" : t.to}</span>
                <span className="ml-auto tabular-nums">{t.amount}</span>
              </li>
            ))}
          </ul>
          <figcaption className="fine-print mt-3">Example. Names and amounts are made up.</figcaption>
        </figure>
      </section>

      <QuickSplit />

      <section className="mt-14">
        <h2 className="text-xl font-semibold">How it works</h2>
        <ol className="mt-4 grid gap-3 sm:grid-cols-3">
          {steps.map((s, i) => (
            <li key={s.title} className="rounded-2xl border border-line bg-card p-4">
              <p className="flex items-center gap-2 font-medium">
                <span className="flex size-7 items-center justify-center rounded-full bg-accent-soft text-sm text-accent">
                  {i + 1}
                </span>
                {s.title}
              </p>
              <p className="mt-1.5 text-sm text-muted">{s.text}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="mt-12">
        <h2 className="text-xl font-semibold">Made for trips</h2>
        <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {features.map((f) => (
            <li key={f.title} className="rounded-2xl border border-line p-4">
              <f.icon className="size-5 text-accent" aria-hidden />
              <p className="mt-2 font-medium">{f.title}</p>
              <p className="mt-1 text-sm text-muted">{f.text}</p>
            </li>
          ))}
        </ul>
        <p className="mt-4 text-sm text-muted">
          It sits next to the plan: vote on stops together, and log what a stop cost with one tap.
        </p>
      </section>

      <FaqList title="Questions" faq={faq} />
      <p className="mt-4 text-sm text-muted">
        Used Splitwise before?{" "}
        <Link href="/split-travel-costs/splitwise-alternative" className="underline">
          How this compares for trips
        </Link>
      </p>

      <section className="mt-12 rounded-2xl border border-line bg-card p-6 text-center">
        <p className="text-lg font-semibold">Going away with friends?</p>
        <a
          href="#try"
          className="mt-3 inline-flex items-center gap-2 rounded-full bg-foreground px-5 py-2.5 font-medium text-background"
        >
          Split costs now <ArrowRight className="size-4" aria-hidden />
        </a>
      </section>
    </>
  );
}
