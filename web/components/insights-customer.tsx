"use client";

import Image from "next/image";
import { useState, useSyncExternalStore } from "react";
import copy from "@/content/copy.json";
import type { Person } from "@/lib/insights";

const t = copy.insights;
const PHOTO: Record<string, string> = { "C-10001": "/images/shopper-maya.jpg", "C-10002": "/images/shopper-jordan.jpg" };
const verdicts = t.verdicts as Record<string, string>;
const usd = (n: number) => `$${Math.round(n).toLocaleString("en-US")}`;
const noSubscription = () => () => {};
const day = (iso: string) => new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric", timeZone: "UTC" });

/** "Live from Salesforce, updated 7:45 PM", in the visitor's own time zone. */
export function Freshness({ at, live }: { at: string; live: boolean }) {
  // The time is formatted in the browser only, so it shows in the visitor's time zone.
  const time = useSyncExternalStore(
    noSubscription,
    () => new Date(at).toLocaleString("en-US", live ? { hour: "numeric", minute: "2-digit", second: "2-digit" } : { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }),
    () => "",
  );
  return (
    <p className="inline-flex items-center gap-2 rounded-full border-[1.5px] border-line px-3 py-1.5 text-[0.85rem] font-medium" title={live ? undefined : t.savedNote}>
      <span className={`h-2.5 w-2.5 rounded-full ${live ? "bg-[var(--c1)]" : "bg-[var(--c3)]"}`} />
      {live ? t.live : t.saved}
      {time && <span className="font-normal text-ink-soft">{`${t.updated} ${time}`}</span>}
    </p>
  );
}

/** One shopper's unified profile: where their records came from, every purchase, and the advice. */
export function InsightsCustomer({ people }: { people: Person[] }) {
  const [index, setIndex] = useState(0);
  const p = people[index];
  if (!p) return null;
  const web = p.items.filter((i) => i.ch === "web").length;
  const store = p.items.length - web;
  const items = [...p.items].sort((a, b) => b.d.localeCompare(a.d));
  const facts = [
    { n: 1, label: t.loyaltyRecord, color: "var(--c1)" },
    { n: web, label: web === 1 ? t.webOrder : t.webOrders, color: "var(--c2)" },
    { n: store, label: store === 1 ? t.storeReceipt : t.storeReceipts, color: "var(--c3)" },
  ];
  return (
    <>
      <div role="tablist" aria-label={t.customerHeading} className="mt-4 flex flex-wrap gap-2">
        {people.map((person, i) => (
          <button
            key={person.id}
            type="button"
            role="tab"
            aria-selected={i === index}
            onClick={() => setIndex(i)}
            className={`flex min-h-11 items-center gap-2.5 rounded-full border-[1.5px] py-1 pl-1 pr-4 font-medium ${i === index ? "border-pine bg-pine text-pine-contrast" : "border-line"}`}
          >
            <Image src={PHOTO[person.id] ?? "/images/logo.png"} alt="" width={72} height={72} className="h-9 w-9 rounded-full object-cover" />
            {person.name}
          </button>
        ))}
      </div>
      <div className="mt-5 grid gap-6 md:grid-cols-[minmax(0,19rem)_1fr]">
        <div>
          <div className="flex items-center gap-3.5">
            <Image src={PHOTO[p.id] ?? "/images/logo.png"} alt="" width={144} height={144} className="h-[4.5rem] w-[4.5rem] rounded-full object-cover" />
            <div>
              <p className="text-xl font-semibold leading-tight">{p.name}</p>
              <p className="mt-1 flex flex-wrap items-center gap-2 text-[0.85rem] text-ink-soft">
                <span className={`rounded-full border-[1.5px] border-line px-2.5 py-0.5 text-[0.72rem] font-semibold uppercase tracking-[0.08em] ${p.tier === "Gold" ? "bg-sun text-sun-ink" : "text-ink"}`}>{p.tier}</span>
                {`${Math.round(p.points).toLocaleString("en-US")} ${t.points} · ${p.city}`}
              </p>
            </div>
          </div>
          <ul className="mt-4 space-y-2">
            {facts.map((f) => (
              <li key={f.label} className="flex items-center gap-2.5">
                <span className="flex h-7 min-w-7 items-center justify-center rounded-sm px-1.5 font-semibold tabular-nums text-white" style={{ background: f.color }}>
                  {f.n}
                </span>
                {f.label}
              </li>
            ))}
          </ul>
          {verdicts[p.id] && (
            <div className="mt-4 rounded-r-sm border-l-4 border-pine bg-sunk px-4 py-3">
              <p className="kicker flex items-center gap-2">
                <Image src="/images/brand/agentforce.svg" alt="" width={64} height={64} unoptimized className="h-5 w-5" />
                {t.verdictLabel}
              </p>
              <p className="mt-1.5 text-[0.95rem]">{verdicts[p.id]}</p>
            </div>
          )}
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[34rem] text-[0.9rem]">
            <thead>
              <tr className="border-b-[1.5px] border-line text-left">
                {[t.table.date, t.table.source, t.table.product].map((h) => (
                  <th key={h} className="kicker px-2.5 py-2 font-medium">{h}</th>
                ))}
                <th className="kicker px-2.5 py-2 text-right font-medium">{t.table.size}</th>
                <th className="kicker px-2.5 py-2 text-right font-medium">{t.table.price}</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {items.map((i) => (
                <tr key={i.id} className="border-b border-line/25 align-top">
                  <td className="whitespace-nowrap px-2.5 py-2 tabular-nums">{day(i.d)}</td>
                  <td className="whitespace-nowrap px-2.5 py-2">
                    <span className="mr-1.5 inline-block h-2.5 w-2.5 rounded-[2px]" style={{ background: i.ch === "web" ? "var(--c2)" : "var(--c3)" }} />
                    {i.ch === "web" ? t.table.web : `${t.table.store}${i.city ? `, ${i.city}` : ""}`}
                  </td>
                  <td className="px-2.5 py-2">{i.p}</td>
                  <td className="px-2.5 py-2 text-right tabular-nums">{i.size ?? "–"}</td>
                  <td className="px-2.5 py-2 text-right tabular-nums">{usd(i.price)}</td>
                  <td className="whitespace-nowrap px-2.5 py-2 text-[0.8rem] font-semibold text-danger">{i.ret ? `${t.table.returned}: ${i.ret.toLowerCase()}` : ""}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
