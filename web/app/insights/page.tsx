import type { Metadata } from "next";
import Image from "next/image";
import copy from "@/content/copy.json";
import { Freshness, InsightsCustomer } from "@/components/insights-customer";
import { connection } from "next/server";
import { Suspense } from "react";
import { loadInsights } from "@/lib/insights";

// A dashboard of the demo's customer data, read from Salesforce each time the page is opened
// (answers are kept for a few seconds in lib/insights.ts). Every chart says which Salesforce
// product its numbers come from.

export const metadata: Metadata = { title: copy.insights.heading };

const t = copy.insights;
const LOGO = { sf: "/images/brand/salesforce.svg", d360: "/images/brand/data-cloud.svg", af: "/images/brand/agentforce.svg", apex: "/images/brand/platform.svg" };
const SRC = { loyalty: "var(--c1)", web: "var(--c2)", store: "var(--c3)" } as const;
const OVERLAP_ORDER = ["cws", "cw", "cs", "s", "ws", "w", "c"];
const TIER_ORDER = ["Gold", "Silver", "Bronze"];
const WATERPROOF = new Set(["Cedar Mid Hiker", "Tidewater Trail"]);
const num = (n: number) => Math.round(n).toLocaleString("en-US");
const usd = (n: number) => `$${num(n)}`;
const fill = (s: string, values: Record<string, string>) => s.replace(/\{(\w+)\}/g, (_, k) => values[k] ?? "");

function Logo({ src, className = "h-5 w-5" }: { src: string; className?: string }) {
  return <Image src={src} alt="" width={64} height={64} unoptimized className={`${className} shrink-0 object-contain`} />;
}
function Source({ logo, children }: { logo: string; children: React.ReactNode }) {
  return (
    <p className="mb-1.5 flex items-center gap-1.5 text-[0.78rem] text-ink-soft">
      <Logo src={logo} />
      {children}
    </p>
  );
}
type Row = { label: string; value: number; text: string; sub?: string; color?: string; tip?: string };
/** Horizontal bars on one scale, each labelled with its value. */
function Bars({ rows, max }: { rows: Row[]; max: number }) {
  return (
    <div className="grid grid-cols-[minmax(6.5rem,max-content)_1fr_max-content] items-center gap-x-3 gap-y-2 text-[0.92rem]">
      {rows.map((r) => (
        <div key={r.label} className="contents">
          <span>{r.label}</span>
          <span className="h-[22px]">
            <span title={r.tip ?? `${r.label}: ${r.text}`} className="block h-full min-w-[2px] rounded-r-[4px] hover:opacity-85" style={{ width: `${(r.value / max) * 100}%`, background: r.color ?? "var(--pine)" }} />
          </span>
          <span className="text-right font-semibold tabular-nums">
            {r.text}
            {r.sub && <small className="ml-1.5 font-normal text-ink-soft">{r.sub}</small>}
          </span>
        </div>
      ))}
    </div>
  );
}

export default function InsightsPage() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-14">
      <p className="kicker">{t.kicker}</p>
      <h1 className="mt-2 text-4xl sm:text-6xl">{t.heading}</h1>
      <p className="mt-5 max-w-2xl text-lg">{t.intro}</p>
      <ul className="mt-5 flex flex-wrap items-center gap-2">
        <li className="kicker mr-1">{t.builtOn}</li>
        {[
          [LOGO.sf, "Salesforce"],
          [LOGO.d360, "Data 360"],
          [LOGO.af, "Agentforce"],
          [LOGO.apex, "Apex"],
        ].map(([src, label]) => (
          <li key={label} className="flex items-center gap-2 rounded-full border-[1.5px] border-line/40 py-1 pl-1.5 pr-3 text-[0.88rem] font-medium">
            <Logo src={src} className="h-[26px] w-[26px]" />
            {label}
          </li>
        ))}
      </ul>
      <Suspense fallback={<p className="card mt-8 px-5 py-8 text-ink-soft">{t.loading}</p>}>
        <Dashboard />
      </Suspense>
      <p className="mt-8 text-[0.9rem] text-ink-soft">{t.fictionalNote}</p>
      <p className="mt-2 text-[0.8rem] text-ink-soft">{copy.about.trademark}</p>
    </div>
  );
}

/** Everything that depends on Salesforce. It is read when the page is opened, never at build time. */
async function Dashboard() {
  await connection();
  const { data: d, live } = await loadInsights();
  const records = d.totals.loyalty + d.totals.web + d.totals.store;
  const overlap = OVERLAP_ORDER.filter((k) => d.overlap[k]).map((k) => ({ key: k, n: d.overlap[k] }));
  const noLoyalty = (d.overlap.s ?? 0) + (d.overlap.w ?? 0) + (d.overlap.ws ?? 0);
  const webTotal = d.quarters.reduce((n, q) => n + q.web, 0);
  const storeTotal = d.quarters.reduce((n, q) => n + q.store, 0);
  const top = Math.max(8000, Math.ceil(Math.max(...d.quarters.map((q) => q.web + q.store)) / 8000) * 8000);
  const grid = [top / 3, (top * 2) / 3, top];
  const tiers = TIER_ORDER.filter((k) => d.tiers[k]?.members).map((k) => ({ name: k, ...d.tiers[k], per: d.tiers[k].spend / d.tiers[k].members }));
  const stats = [
    { value: num(records), label: t.stats.records },
    { value: num(d.unified), label: t.stats.unified },
    { value: `${Math.round(((d.overlap.cws ?? 0) / d.unified) * 100)}%`, label: t.stats.allThree },
    { value: `${Math.round((d.totals.tooSmall / d.totals.returns) * 100)}%`, label: t.stats.tooSmall },
  ];
  const sources = [
    { key: "loyalty", n: d.totals.loyalty },
    { key: "web", n: d.totals.web },
    { key: "store", n: d.totals.store },
  ] as const;
  const h2 = "text-xl sm:text-2xl";

  return (
    <>
      <div className="mt-6">
        <Freshness at={d.generatedAt} live={live} />
      </div>
      <dl className="mt-8 grid grid-cols-2 border-l-[1.5px] border-t-[1.5px] border-line md:grid-cols-4">
        {stats.map((s) => (
          <div key={s.label} className="border-b-[1.5px] border-r-[1.5px] border-line px-5 py-5">
            <dd className="text-4xl font-semibold tabular-nums">{s.value}</dd>
            <dt className="mt-1.5 text-[0.9rem] text-ink-soft">{s.label}</dt>
          </div>
        ))}
      </dl>

      <div className="mt-6 grid gap-5 lg:grid-cols-2">
        <section className="card min-w-0 px-5 py-5">
          <Source logo={LOGO.d360}>{t.sourceData360}</Source>
          <h2 className={h2}>{t.overlapHeading}</h2>
          <p className="mb-4 mt-2">{fill(t.overlapFinding, { n: num(noLoyalty) })}</p>
          <Bars max={Math.max(...overlap.map((o) => o.n))} rows={overlap.map((o) => ({ label: (t.overlap as Record<string, string>)[o.key], value: o.n, text: num(o.n), sub: `${Math.round((o.n / d.unified) * 100)}%` }))} />
          <p className="mt-3 text-[0.82rem] text-ink-soft">{fill(t.overlapNote, { n: num(d.unified) })}</p>
        </section>

        <section className="card min-w-0 px-5 py-5">
          <Source logo={LOGO.d360}>{t.sourceData360}</Source>
          <h2 className={h2}>{t.beforeHeading}</h2>
          <p className="mb-3 mt-2">{fill(t.beforeFinding, { records: num(records), unified: num(d.unified) })}</p>
          <ul className="mb-3 flex flex-wrap gap-x-4 gap-y-1 text-[0.85rem]">
            {sources.map((s) => (
              <li key={s.key} className="flex items-center gap-1.5">
                <span className="h-[11px] w-[11px] rounded-[2px]" style={{ background: SRC[s.key] }} />
                {t.sources[s.key]}
              </li>
            ))}
          </ul>
          <div className="grid grid-cols-[max-content_1fr_max-content] items-center gap-x-3 gap-y-2 text-[0.92rem]">
            <span>{t.sourceRecords}</span>
            <span className="flex h-[22px] gap-[2px]">
              {sources.map((s) => (
                <span key={s.key} title={`${t.sources[s.key]}: ${num(s.n)}`} className="block h-full last:rounded-r-[4px] hover:opacity-85" style={{ flex: s.n, background: SRC[s.key] }} />
              ))}
            </span>
            <span className="text-right font-semibold tabular-nums">{num(records)}</span>
            <span>{t.unifiedCustomers}</span>
            <span className="h-[22px]">
              <span title={`${t.unifiedCustomers}: ${num(d.unified)}`} className="block h-full rounded-r-[4px] bg-ink" style={{ width: `${(d.unified / records) * 100}%` }} />
            </span>
            <span className="text-right font-semibold tabular-nums">{num(d.unified)}</span>
          </div>
        </section>
      </div>

      <section className="card mt-5 px-5 py-5">
        <Source logo={LOGO.sf}>{t.sourceCrm}</Source>
        <h2 className={h2}>{t.salesHeading}</h2>
        <p className="mb-3 mt-2 max-w-2xl">{fill(t.salesFinding, { web: usd(webTotal), store: usd(storeTotal) })}</p>
        <ul className="mb-3 flex flex-wrap gap-x-4 gap-y-1 text-[0.85rem]">
          {(["web", "store"] as const).map((k) => (
            <li key={k} className="flex items-center gap-1.5">
              <span className="h-[11px] w-[11px] rounded-[2px]" style={{ background: SRC[k] }} />
              {t.sources[k]}
            </li>
          ))}
        </ul>
        <div className="overflow-x-auto">
          <div className="min-w-[35rem] pt-2">
            <div className="relative ml-10 grid h-[220px] auto-cols-fr grid-flow-col items-end gap-1.5 border-b-[1.5px] border-line">
              {grid.map((g) => (
                <div key={g} className="pointer-events-none absolute -left-10 right-0 border-t border-line/20 text-[0.72rem] leading-none text-ink-soft" style={{ bottom: `${(g / top) * 100}%` }}>
                  <span className="absolute left-0 -top-[0.45em] bg-surface pr-1">{`$${Math.round(g / 1000)}k`}</span>
                </div>
              ))}
              {d.quarters.map((q, i) => (
                <div key={q.q} className={`relative z-[1] flex h-full flex-col justify-end gap-[2px] ${i === d.quarters.length - 1 ? "opacity-55" : ""}`}>
                  {(["web", "store"] as const).map((k) => (
                    <span key={k} title={`${q.q}, ${t.sources[k]}: ${usd(q[k])} (total ${usd(q.web + q.store)})`} className="block min-h-[2px] first:rounded-t-[4px] hover:opacity-85" style={{ height: `${(q[k] / top) * 100}%`, background: SRC[k] }} />
                  ))}
                </div>
              ))}
            </div>
            <div className="ml-10 mt-1.5 grid auto-cols-fr grid-flow-col gap-1.5 text-center text-[0.72rem] text-ink-soft">
              {d.quarters.map((q, i) => (
                <span key={q.q}>{i === 0 || q.q.endsWith("Q1") ? q.q : q.q.slice(5)}</span>
              ))}
            </div>
          </div>
        </div>
        <p className="mt-3 text-[0.82rem] text-ink-soft">{t.salesNote}</p>
      </section>

      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <section className="card min-w-0 px-5 py-5">
          <Source logo={LOGO.sf}>{t.sourceCrm}</Source>
          <h2 className={h2}>{t.smallHeading}</h2>
          <p className="mb-4 mt-2">{t.smallFinding}</p>
          <Bars
            max={Math.max(20, ...d.small.map((s) => (s.small / s.units) * 100))}
            rows={d.small.map((s) => ({
              label: WATERPROOF.has(s.name) ? `${s.name} (${t.waterproof})` : s.name,
              value: (s.small / s.units) * 100,
              text: `${Math.round((s.small / s.units) * 100)}%`,
              sub: `${s.small} of ${s.units}`,
            }))}
          />
          <p className="mt-3 text-[0.82rem] text-ink-soft">{t.smallNote}</p>
        </section>

        <section className="card min-w-0 px-5 py-5">
          <Source logo={LOGO.sf}>{t.sourceCrm}</Source>
          <h2 className={h2}>{t.tierHeading}</h2>
          <p className="mb-4 mt-2">{t.tierFinding}</p>
          <Bars max={Math.max(...tiers.map((x) => x.per))} rows={tiers.map((x) => ({ label: x.name, value: x.per, text: usd(x.per), sub: `${num(x.members)} ${t.members}`, tip: `${x.name}: ${usd(x.spend)} from ${num(x.members)} ${t.members}` }))} />
          <p className="mt-3 text-[0.82rem] text-ink-soft">{t.tierNote}</p>
        </section>
      </div>

      <section className="card mt-5 px-5 py-5">
        <Source logo={LOGO.af}>{t.sourceAgent}</Source>
        <h2 className={h2}>{t.agentHeading}</h2>
        <p className="mb-4 mt-2 max-w-2xl">{t.agentFinding}</p>
        <h3 className="kicker mb-2">{t.agentExchanges}</h3>
        {d.exchanges.recent.length === 0 ? (
          <p className="rounded-sm bg-sunk px-4 py-3">{t.agentEmpty}</p>
        ) : (
          <div className="flex flex-wrap items-stretch gap-4">
            <p className="flex flex-col justify-center rounded-sm bg-sunk px-5 py-3">
              <span className="text-4xl font-semibold tabular-nums">{num(d.exchanges.count)}</span>
              <span className="text-[0.85rem] text-ink-soft">{t.agentCount}</span>
            </p>
            <ul className="min-w-[16rem] flex-1 divide-y divide-line/25">
              {d.exchanges.recent.map((e) => (
                <li key={e.number} className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 py-2">
                  <span className="font-mono text-[0.82rem]">{e.number}</span>
                  <span className="font-medium">{`${e.who}: ${e.product}, size ${e.fromSize} to ${e.toSize}`}</span>
                  <span className="text-[0.85rem] text-ink-soft">{`${e.shipping === "Express" ? t.express : t.standard}, ${e.fee ? usd(e.fee) : t.free}`}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
        <h3 className="kicker mb-2 mt-5">{t.agentOrders}</h3>
        {!d.orders || d.orders.recent.length === 0 ? (
          <p className="rounded-sm bg-sunk px-4 py-3">{t.agentOrdersEmpty}</p>
        ) : (
          <div className="flex flex-wrap items-stretch gap-4">
            <p className="flex flex-col justify-center rounded-sm bg-sunk px-5 py-3">
              <span className="text-4xl font-semibold tabular-nums">{num(d.orders.count)}</span>
              <span className="text-[0.85rem] text-ink-soft">{t.agentOrdersCount}</span>
            </p>
            <ul className="min-w-[16rem] flex-1 divide-y divide-line/25">
              {d.orders.recent.map((o) => (
                <li key={o.number} className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 py-2">
                  <span className="font-mono text-[0.82rem]">{o.number}</span>
                  <span className="font-medium">{`${o.who}: ${o.quantity} × ${o.product}${o.size ? `, size ${o.size}` : ""}`}</span>
                  <span className="text-[0.85rem] text-ink-soft">{usd(o.total)}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      <section className="card mt-5 px-5 py-5">
        <p className="mb-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[0.78rem] text-ink-soft">
          <span className="flex items-center gap-1.5">
            <Logo src={LOGO.d360} />
            {t.customerSource}
          </span>
        </p>
        <h2 className={h2}>{t.customerHeading}</h2>
        <InsightsCustomer people={d.people} />
      </section>

    </>
  );
}
