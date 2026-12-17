"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Check, Link2, Plus, Receipt, Trash2, X } from "lucide-react";
import { useMoney, useRates } from "@/components/money";
import { CURRENCIES } from "@/lib/currency";
import { formatMoney } from "@/lib/format";
import { balances, equalShares, settleUp, type Expense } from "@/lib/split";
import { track } from "@/lib/track";

/** One cost: amounts in the currency's cents; payer and sharers are indexes into `people`. */
type Cost = { title: string; cents: number; currency: string; paidBy: number; split: number[] };
type Split = { people: string[]; costs: Cost[] };

const KEY = "roamconsensus-quick-split";
const EMPTY: Split = { people: [], costs: [] };
const button = "inline-flex items-center gap-2 rounded-full border border-line px-4 py-2 text-sm hover:border-accent";
const input = "rounded-lg border border-line bg-background px-3 py-2 text-sm";

// The whole split rides in the link's #fragment, so sharing needs no account and no server.
const encode = (s: Split) => btoa(unescape(encodeURIComponent(JSON.stringify(s)))).replace(/=+$/, "");
function decode(text: string): Split | null {
  try {
    const s = JSON.parse(decodeURIComponent(escape(atob(text)))) as Split;
    const ok =
      Array.isArray(s.people) &&
      s.people.every((p) => typeof p === "string") &&
      Array.isArray(s.costs) &&
      s.costs.every(
        (c) =>
          typeof c.title === "string" &&
          Number.isFinite(c.cents) &&
          typeof c.currency === "string" &&
          Number.isInteger(c.paidBy) &&
          Array.isArray(c.split),
      );
    return ok ? { people: s.people.slice(0, 30), costs: s.costs.slice(0, 500) } : null;
  } catch {
    return null;
  }
}

/**
 * Split costs with no sign-in: names, who paid what, who owes whom. Kept on this device and in a share link; a group
 * trip (signed in) is where it syncs for everyone.
 */
export function QuickSplit() {
  const { money, code } = useMoney();
  const rates = useRates();
  const [split, setSplit] = useState<Split>(EMPTY);
  const [loaded, setLoaded] = useState(false);
  const [name, setName] = useState("");
  const [adding, setAdding] = useState(false);
  const [copied, setCopied] = useState(false);

  // A shared link wins over what this device had; otherwise pick up where this device left off.
  useEffect(() => {
    const fromLink = location.hash.startsWith("#s=") ? decode(location.hash.slice(3)) : null;
    let saved: Split | null = null;
    try {
      saved = JSON.parse(localStorage.getItem(KEY) ?? "null");
    } catch {}
    // eslint-disable-next-line react-hooks/set-state-in-effect -- device storage and the link are only readable after mount
    setSplit(fromLink ?? saved ?? EMPTY);
    setLoaded(true);
  }, []);
  useEffect(() => {
    if (loaded) localStorage.setItem(KEY, JSON.stringify(split));
  }, [split, loaded]);

  const expenses: Expense[] = split.costs.map((c) => ({
    amountCents: c.cents,
    currency: c.currency,
    paidById: String(c.paidBy),
    isSettlement: false,
    shares: equalShares(
      c.cents,
      c.split.filter((i) => i < split.people.length).map(String),
    ),
  }));
  const transfers = settleUp(balances(expenses, rates));
  const who = (id: string) => split.people[Number(id)] ?? "?";

  function addPerson() {
    const n = name.trim();
    if (!n || split.people.includes(n)) return;
    setSplit((s) => ({ ...s, people: [...s.people, n] }));
    setName("");
  }
  function removePerson(i: number) {
    if (split.costs.some((c) => c.paidBy === i || c.split.includes(i))) return;
    // Later people move up one, so costs that point at them move too.
    const shift = (j: number) => (j > i ? j - 1 : j);
    setSplit((s) => ({
      people: s.people.filter((_, j) => j !== i),
      costs: s.costs.map((c) => ({ ...c, paidBy: shift(c.paidBy), split: c.split.map(shift) })),
    }));
  }
  async function share() {
    const url = `${location.origin}/split-travel-costs#s=${encode(split)}`;
    history.replaceState(null, "", `#s=${encode(split)}`);
    const ok = await navigator.clipboard?.writeText(url).then(
      () => true,
      () => false,
    );
    if (!ok) return void prompt("Copy this link:", url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  }

  return (
    <section id="try" className="mt-12 scroll-mt-24 rounded-2xl border border-line bg-card p-4 sm:p-6">
      <h2 className="flex items-center gap-2 text-xl font-semibold">
        <Receipt className="size-5 text-accent" aria-hidden /> Try it now, no sign-in
      </h2>
      <p className="mt-1 text-sm text-muted">
        Saved on this device. Share the link and friends see the same split.
      </p>

      {/* People */}
      <div className="mt-5">
        <p className="text-sm font-medium">Who&apos;s going?</p>
        <ul className="mt-2 flex flex-wrap gap-2">
          {split.people.map((p, i) => (
            <li key={p} className="inline-flex items-center gap-1 rounded-full border border-line py-1 pr-1.5 pl-3 text-sm">
              {p}
              <button
                type="button"
                onClick={() => removePerson(i)}
                aria-label={`Remove ${p}`}
                title={split.costs.some((c) => c.paidBy === i || c.split.includes(i)) ? "In a cost already" : "Remove"}
                className="rounded-full p-1 text-muted hover:text-foreground"
              >
                <X className="size-3.5" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
        <form
          className="mt-2 flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            addPerson();
          }}
        >
          <label htmlFor="qs-name" className="sr-only">
            Name
          </label>
          <input
            id="qs-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={split.people.length ? "Add another name" : "Your name"}
            maxLength={30}
            className={`${input} w-full max-w-xs`}
          />
          <button type="submit" className={button}>
            <Plus className="size-4" aria-hidden /> Add
          </button>
        </form>
      </div>

      {/* Costs */}
      {split.people.length >= 2 && (
        <div className="mt-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-medium">Costs</p>
            {!adding && (
              <button type="button" onClick={() => setAdding(true)} className={`${button} bg-foreground text-background`}>
                <Plus className="size-4" aria-hidden /> Add a cost
              </button>
            )}
          </div>
          {adding && (
            <CostForm
              people={split.people}
              currency={code}
              onCancel={() => setAdding(false)}
              onSave={(c) => {
                setSplit((s) => ({ ...s, costs: [...s.costs, c] }));
                setAdding(false);
                track("split-used", { once: true });
              }}
            />
          )}
          {split.costs.length > 0 ? (
            <ul className="mt-3 divide-y divide-line rounded-xl border border-line">
              {split.costs.map((c, i) => (
                <li key={i} className="flex items-center gap-3 px-3 py-2 text-sm">
                  <span className="min-w-0 flex-1 truncate">
                    <b>{c.title}</b>{" "}
                    <span className="text-muted">
                      · {split.people[c.paidBy]} paid, split {c.split.length === split.people.length ? "by everyone" : `${c.split.length} ways`}
                    </span>
                  </span>
                  <span className="tabular-nums">{formatMoney(c.cents, c.currency)}</span>
                  <button
                    type="button"
                    onClick={() => setSplit((s) => ({ ...s, costs: s.costs.filter((_, j) => j !== i) }))}
                    aria-label={`Delete ${c.title}`}
                    className="text-muted hover:text-foreground"
                  >
                    <Trash2 className="size-4" aria-hidden />
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            !adding && <p className="mt-2 text-sm text-muted">No costs yet. Add the first one: dinner, a taxi, the hotel.</p>
          )}
        </div>
      )}

      {/* Settle up */}
      {split.costs.length > 0 && (
        <div className="mt-6">
          <p className="text-sm font-medium">Settle up</p>
          {transfers.length ? (
            <ul className="mt-2 grid gap-2">
              {transfers.map((t) => (
                <li
                  key={`${t.from}-${t.to}`}
                  className="flex items-center gap-2 rounded-xl border border-line px-3 py-2 text-sm"
                >
                  <span className="font-medium">{who(t.from)}</span>
                  <ArrowRight className="size-4 text-muted" aria-hidden />
                  <span className="font-medium">{who(t.to)}</span>
                  <span className="ml-auto tabular-nums">{money(t.cents)}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-2 flex items-center gap-2 text-sm text-muted">
              <Check className="size-4 text-accent" aria-hidden /> Everyone&apos;s even.
            </p>
          )}
          <p className="fine-print mt-2">In {code} at today&apos;s rate. No money moves through Creatour.</p>
        </div>
      )}

      {split.people.length > 0 && (
        <div className="mt-6 flex flex-wrap items-center gap-3 border-t border-line pt-4">
          <button type="button" onClick={share} className={`${button} bg-accent text-background`}>
            <Link2 className="size-4" aria-hidden /> {copied ? "Link copied" : "Share this split"}
          </button>
          <button
            type="button"
            onClick={() => {
              if (confirm("Clear this split from this device?")) setSplit(EMPTY);
            }}
            className="text-sm text-muted underline"
          >
            Start over
          </button>
          <p className="w-full text-sm text-muted">
            Want everyone to add costs from their own phone, with votes on stops?{" "}
            <Link href="/my-trips#groups" className="underline">
              Start a group trip
            </Link>{" "}
            (sign in with Google).
          </p>
        </div>
      )}
    </section>
  );
}

function CostForm({
  people,
  currency: start,
  onSave,
  onCancel,
}: {
  people: string[];
  currency: string;
  onSave: (c: Cost) => void;
  onCancel: () => void;
}) {
  const [title, setTitle] = useState("");
  const [amount, setAmount] = useState("");
  const [currency, setCurrency] = useState(start);
  const [paidBy, setPaidBy] = useState(0);
  const [split, setSplit] = useState(people.map((_, i) => i));
  const cents = Math.round(Number(amount.replace(/,/g, "")) * 100);
  const ok = title.trim() && cents > 0 && split.length > 0;

  return (
    <form
      className="mt-3 grid gap-3 rounded-xl border border-line p-3 sm:grid-cols-2"
      onSubmit={(e) => {
        e.preventDefault();
        if (ok) onSave({ title: title.trim().slice(0, 60), cents, currency, paidBy, split });
      }}
    >
      <label className="grid gap-1 text-sm">
        What for
        <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Dinner" className={input} required />
      </label>
      <div className="grid grid-cols-[1fr_auto] gap-2">
        <label className="grid gap-1 text-sm">
          Amount
          <input
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            inputMode="decimal"
            placeholder="0"
            className={input}
            required
          />
        </label>
        <label className="grid gap-1 text-sm">
          Currency
          <select value={currency} onChange={(e) => setCurrency(e.target.value)} className={input}>
            {CURRENCIES.map((c) => (
              <option key={c.code} value={c.code}>
                {c.code}
              </option>
            ))}
          </select>
        </label>
      </div>
      <label className="grid gap-1 text-sm">
        Paid by
        <select value={paidBy} onChange={(e) => setPaidBy(Number(e.target.value))} className={input}>
          {people.map((p, i) => (
            <option key={p} value={i}>
              {p}
            </option>
          ))}
        </select>
      </label>
      <fieldset className="grid gap-1 text-sm">
        <legend>Split between</legend>
        <div className="flex flex-wrap gap-2">
          {people.map((p, i) => {
            const on = split.includes(i);
            return (
              <button
                key={p}
                type="button"
                aria-pressed={on}
                onClick={() => setSplit((s) => (on ? s.filter((j) => j !== i) : [...s, i].sort((a, b) => a - b)))}
                className={`rounded-full border px-3 py-1 ${on ? "border-accent bg-accent-soft text-accent" : "border-line text-muted"}`}
              >
                {p}
              </button>
            );
          })}
        </div>
      </fieldset>
      <div className="flex gap-2 sm:col-span-2">
        <button type="submit" disabled={!ok} className={`${button} bg-foreground text-background disabled:opacity-50`}>
          <Check className="size-4" aria-hidden /> Save cost
        </button>
        <button type="button" onClick={onCancel} className={button}>
          Cancel
        </button>
      </div>
    </form>
  );
}
