"use client";

import Image from "next/image";
import Link from "next/link";
import copy from "@/content/copy.json";
import { Arrow, Bolt, Box, Database, Medal, Shield, Swap } from "@/components/icons";
import type { Card, Step } from "@/lib/turn";

const c = copy.assistant.cards;
const s = copy.assistant.steps;

/** Fills {name} placeholders in a line of wording. */
const fill = (line: string, values: Record<string, string | number>) => line.replace(/\{(\w+)\}/g, (_, key: string) => String(values[key] ?? ""));
const money = (n: number) => `$${Number.isInteger(n) ? n : n.toFixed(2)}`;
const seconds = (ms: number) => (ms / 1000).toFixed(1);

const frame = "rise card overflow-hidden";
const chip = "rounded-sm border-[1.5px] border-line px-2 py-0.5 text-[0.8rem] font-semibold";
const kicker = "kicker";

function Thumb({ src, alt }: { src: string; alt: string }) {
  return <Image src={src} alt={alt} width={160} height={120} className="h-16 w-20 shrink-0 rounded-sm bg-sunk object-cover" />;
}

/** A line that says the record now exists in Salesforce, with a link to where it can be seen. */
function Made({ label, link, account }: { label: string; link: string; account?: string }) {
  return (
    <p className="flex flex-wrap items-center gap-x-3 gap-y-1 border-t-[1.5px] border-line bg-sunk px-3 py-2 text-[0.82rem]">
      <span className="flex items-center gap-1.5 font-semibold">
        <Image src="/images/brand/salesforce.svg" alt="" width={92} height={64} unoptimized className="h-4 w-auto" />
        {label}
      </span>
      {account && (
        <Link href="/account" className="ml-auto flex items-center gap-1 underline underline-offset-2">
          {account}
          <Arrow className="h-3.5 w-3.5" />
        </Link>
      )}
      <Link href="/insights" className={`${account ? "" : "ml-auto "}flex items-center gap-1 underline underline-offset-2`}>
        {link}
        <Arrow className="h-3.5 w-3.5" />
      </Link>
    </p>
  );
}

function CardView({ card, live, onAsk }: { card: Card; live: boolean; onAsk: (text: string) => void }) {
  // Buttons work on the newest reply only, so an old card cannot restart a finished step.
  const button = (label: string, say: string, primary = false) => (
    <button type="button" disabled={!live} onClick={() => onAsk(say)} className={`btn !min-h-10 !px-3 !py-1.5 !text-[0.78rem] ${primary ? "btn-primary" : "btn-secondary"}`}>
      {label}
    </button>
  );

  switch (card.kind) {
    case "sizes":
      return (
        <div className={frame}>
          <div className="flex items-center gap-3 px-3 py-3">
            <Thumb src={card.image} alt="" />
            <div className="min-w-0">
              <p className={kicker}>{c.sizes.title}</p>
              <p className="font-semibold leading-tight">{card.name}</p>
            </div>
            <div className="ml-auto flex shrink-0 items-end gap-3 text-center">
              {card.current && (
                <div>
                  <p className="text-[0.7rem] text-ink-soft">{c.sizes.current}</p>
                  <p className="text-xl font-semibold text-ink-soft line-through decoration-2">{card.current}</p>
                </div>
              )}
              <div>
                <p className="text-[0.7rem] text-ink-soft">{c.sizes.recommended}</p>
                <p className="rounded-sm bg-sun px-2 text-2xl font-bold text-sun-ink">{card.recommended}</p>
              </div>
            </div>
          </div>
          <p className="flex items-center gap-1.5 px-3 pb-2 text-[0.82rem] text-ink-soft">
            <Database className="h-3.5 w-3.5" />
            {card.fromHistory ? c.sizes.fromHistory : c.sizes.general}
          </p>
          <div className="flex flex-wrap gap-2 border-t-[1.5px] border-line px-3 py-2">
            {card.canExchange
              ? button(fill(c.sizes.exchange, { size: card.recommended }), fill(c.say.exchange, { size: card.recommended }), true)
              : button(fill(c.sizes.order, { size: card.recommended }), fill(c.say.orderSize, { name: card.name, size: card.recommended }))}
          </div>
        </div>
      );

    case "order":
      return (
        <div className={`${frame} flex items-center gap-3 px-3 py-3`}>
          <Thumb src={card.image} alt="" />
          <div className="min-w-0">
            <p className={kicker}>{fill(c.order.title, { id: card.orderId })}</p>
            <p className="font-semibold leading-tight">{card.name}</p>
            <p className="mt-1 flex flex-wrap gap-1.5">
              {card.size && <span className={chip}>{fill(c.size, { size: card.size })}</span>}
              <span className={chip}>{card.delivered ? fill(c.order.delivered, { date: card.delivered }) : card.status || c.order.pending}</span>
              {card.delivered && <span className={`${chip} ${card.inWindow ? "bg-sun text-sun-ink" : ""}`}>{card.inWindow ? fill(c.order.daysLeft, { n: card.daysLeft }) : c.order.closed}</span>}
            </p>
          </div>
        </div>
      );

    case "exchange":
      return (
        <div className={frame}>
          <div className="flex items-center gap-3 px-3 py-3">
            <Thumb src={card.image} alt="" />
            <div className="min-w-0">
              <p className={kicker}>{fill(c.exchange.title, { number: card.number })}</p>
              <p className="font-semibold leading-tight">{card.name}</p>
              <p className="mt-1 flex items-center gap-1.5 text-[0.95rem] font-semibold">
                <Swap className="h-4 w-4" />
                {fill(c.exchange.sizes, { from: card.from, to: card.to })}
              </p>
            </div>
          </div>
          <p className="flex flex-wrap gap-1.5 px-3 pb-3">
            <span className={`${chip} bg-sun text-sun-ink`}>{card.fee === 0 ? fill(c.exchange.free, { tier: card.tier }) : fill(c.exchange.fee, { fee: card.fee.toFixed(2) })}</span>
            {card.shipping && <span className={chip}>{fill(c.exchange.shipping, { shipping: card.shipping })}</span>}
            {card.caseNumber && <span className={chip}>{fill(c.exchange.case, { number: card.caseNumber })}</span>}
          </p>
          <Made label={c.exchange.made} link={c.exchange.insights} />
        </div>
      );

    case "products":
      return (
        <ul className="rise flex gap-2 overflow-x-auto pb-1">
          {card.items.map((p) => (
            <li key={p.sku} className="card flex w-36 shrink-0 flex-col overflow-hidden">
              <Image src={p.image} alt="" width={288} height={216} className="h-24 w-full bg-sunk object-cover" />
              <div className="flex flex-1 flex-col gap-1 px-2.5 py-2">
                <p className="text-[0.9rem] font-semibold leading-tight">{p.name}</p>
                <p className="text-[0.8rem] text-ink-soft">{money(p.price)}</p>
                <div className="mt-auto pt-1">{button(c.products.order, fill(c.say.orderProduct, { name: p.name }))}</div>
              </div>
            </li>
          ))}
        </ul>
      );

    case "review":
      return (
        <div className={frame}>
          <div className="flex items-center gap-3 px-3 py-3">
            <Thumb src={card.image} alt="" />
            <div className="min-w-0">
              <p className={kicker}>{c.review.title}</p>
              <p className="font-semibold leading-tight">{card.name}</p>
              <p className="mt-1 flex flex-wrap gap-1.5">
                {card.size && <span className={`${chip} bg-sun text-sun-ink`}>{fill(c.size, { size: card.size })}</span>}
                <span className={chip}>{fill(c.qty, { n: card.quantity })}</span>
              </p>
            </div>
            <div className="ml-auto shrink-0 text-right">
              <p className="text-[0.7rem] text-ink-soft">{c.review.total}</p>
              <p className="text-xl font-bold">{money(card.total)}</p>
            </div>
          </div>
          {card.fromHistory && (
            <p className="flex items-center gap-1.5 px-3 pb-2 text-[0.82rem] text-ink-soft">
              <Database className="h-3.5 w-3.5" />
              {c.review.fromHistory}
            </p>
          )}
          <div className="flex flex-wrap items-center gap-2 border-t-[1.5px] border-line px-3 py-2">
            {button(c.review.confirm, c.say.confirm, true)}
            {card.otherSizes.map((size) => (
              <span key={size}>{button(fill(c.review.otherSize, { size }), fill(c.say.otherSize, { size }))}</span>
            ))}
            {button(c.review.cancel, c.say.cancel)}
          </div>
          <p className="border-t-[1.5px] border-line bg-sunk px-3 py-1.5 text-[0.78rem] text-ink-soft">{c.review.note}</p>
        </div>
      );

    case "placed":
      return (
        <div className={frame}>
          <div className="flex items-center gap-3 px-3 py-3">
            <Thumb src={card.image} alt="" />
            <div className="min-w-0">
              <p className={kicker}>{fill(c.placed.title, { id: card.orderId })}</p>
              <p className="font-semibold leading-tight">{card.name}</p>
              <p className="mt-1 flex flex-wrap gap-1.5">
                {card.size && <span className={chip}>{fill(c.size, { size: card.size })}</span>}
                <span className={chip}>{fill(c.qty, { n: card.quantity })}</span>
                {card.status && <span className={`${chip} bg-sun text-sun-ink`}>{card.status}</span>}
              </p>
            </div>
            <p className="ml-auto shrink-0 text-xl font-bold">{money(card.total)}</p>
          </div>
          <p className="px-3 pb-2 text-[0.78rem] text-ink-soft">{c.placed.note}</p>
          <Made label={c.placed.made} link={c.placed.insights} account={c.placed.account} />
        </div>
      );

    case "profile":
      return (
        <div className={frame}>
          <div className="flex items-center gap-3 px-3 py-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-sun text-sun-ink">
              <Medal className="h-[22px] w-[22px]" />
            </span>
            <div className="min-w-0">
              <p className="font-semibold leading-tight">{fill(c.profile.title, { tier: card.tier })}</p>
              <p className="text-[0.85rem] text-ink-soft">
                {fill(c.profile.points, { n: card.points.toLocaleString("en-US") })} · {fill(c.profile.window, { n: card.windowDays })}
              </p>
            </div>
          </div>
          <p className="flex flex-wrap gap-1.5 px-3 pb-3">
            <span className={chip}>{fill(c.profile.web, { n: card.web })}</span>
            <span className={chip}>{fill(c.profile.store, { n: card.store })}</span>
            <span className={chip}>{fill(c.profile.returns, { n: card.returns })}</span>
            <span className={chip}>{fill(c.profile.spend, { n: Math.round(card.spend).toLocaleString("en-US") })}</span>
          </p>
          <p className="flex items-center gap-1.5 border-t-[1.5px] border-line bg-sunk px-3 py-2 text-[0.82rem] font-semibold">
            <Image src="/images/brand/data-cloud.svg" alt="" width={64} height={64} unoptimized className="h-4 w-4" />
            {c.profile.source}
          </p>
        </div>
      );

    case "case":
      return (
        <div className={`${frame} flex items-center gap-3 px-3 py-3`}>
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-sunk">
            <Shield className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <p className="font-semibold leading-tight">{fill(c.case.title, { number: card.number })}</p>
            <p className="text-[0.85rem] text-ink-soft">{c.case.note}</p>
          </div>
        </div>
      );
  }
}

export function Cards({ cards, live, onAsk }: { cards: Card[]; live: boolean; onAsk: (text: string) => void }) {
  if (cards.length === 0) return null;
  return (
    <div className="space-y-2">
      {cards.map((card, i) => (
        <CardView key={`${card.kind}-${i}`} card={card} live={live} onAsk={onAsk} />
      ))}
    </div>
  );
}

/** True when a card already offers the next step as a button, so text suggestions would repeat it. */
export const offersNextStep = (cards: Card[] | undefined) => !!cards?.some((card) => card.kind === "review" || card.kind === "products" || (card.kind === "sizes" && card.canExchange));

/** What Puddles did to produce a reply. Closed until the visitor opens it, and highlighted so they do. */
export function Steps({ steps, ms }: { steps: Step[]; ms: number }) {
  const total = seconds(ms);
  const summary = steps.length === 0 ? s.summaryNone : steps.length === 1 ? s.summaryOne : s.summary;
  return (
    <details className="group text-[0.82rem]">
      {/* Highlighted under every reply, so visitors notice they can open it and see Salesforce at work. */}
      <summary className="flex w-fit cursor-pointer list-none flex-wrap items-center gap-x-2 rounded-sm border-[1.5px] border-line bg-sun px-2.5 py-1.5 text-sun-ink shadow-[2px_2px_0_var(--line)] hover:brightness-95 [&::-webkit-details-marker]:hidden">
        <Arrow className="h-3 w-3 transition-transform group-open:rotate-90" />
        <span className="font-semibold">{s.title}</span>
        <span>· {fill(summary, { n: steps.length, s: total })}</span>
      </summary>
      <div className="card mt-1.5 space-y-3 px-3 py-3">
        {steps.length === 0 ? (
          <p>{s.none}</p>
        ) : (
          <>
            <p className="text-ink-soft">{s.intro}</p>
            <ol className="space-y-3">
              {steps.map((step, i) => (
                <li key={i} className="flex gap-2.5">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-pine text-[0.72rem] font-bold text-pine-contrast">{i + 1}</span>
                  <div className="min-w-0 space-y-1">
                    <p className="flex flex-wrap items-center gap-x-2 gap-y-1 font-semibold">
                      {s.labels[step.action as keyof typeof s.labels] ?? step.action}
                      <span className="flex items-center gap-1 font-normal text-ink-soft">
                        <Bolt className="h-3 w-3" />
                        {fill(s.took, { s: seconds(step.ms) })}
                      </span>
                      {!step.ok && <span className={chip}>{s.failed}</span>}
                    </p>
                    <p className="font-mono text-[0.72rem] text-ink-soft">{step.action}</p>
                    {step.source && (
                      <p className="flex items-start gap-1.5">
                        <Database className="h-[13px] w-[13px] mt-0.5 shrink-0" />
                        <span>
                          <span className="font-semibold">{s.source}:</span> {step.source}
                        </span>
                      </p>
                    )}
                    {step.note && (
                      <p className="flex items-start gap-1.5 text-ink-soft">
                        <Box className="h-[13px] w-[13px] mt-0.5 shrink-0" />
                        <span>{step.note}</span>
                      </p>
                    )}
                  </div>
                </li>
              ))}
            </ol>
          </>
        )}
        <p className="border-t-[1.5px] border-line pt-2 text-ink-soft">{fill(s.total, { s: total })}</p>
      </div>
    </details>
  );
}
