import type { Metadata } from "next";
import Image from "next/image";
import copy from "@/content/copy.json";
import { AboutSteps, StepMark } from "@/components/about-steps";
import { AskButton } from "@/components/ask-button";
import { TourButton } from "@/components/tour-button";
import { Arrow, Bolt, Cart, Code, Database, Globe, Lock, Medal, Shield, Speaker, Sparkle, Store, User } from "@/components/icons";

export const metadata: Metadata = { title: copy.about.heading };

type IconType = (p: { className?: string }) => React.ReactNode;
const SOURCE: Record<string, { icon: IconType; color: string }> = {
  loyalty: { icon: Medal, color: "var(--c1)" },
  web: { icon: Cart, color: "var(--c2)" },
  store: { icon: Store, color: "var(--c3)" },
};
const IN_SALESFORCE = new Set(["agent", "apex", "data", "crm"]);
const STACK_LOGO: Record<string, string> = { data: "/images/brand/data-cloud.svg", agent: "/images/brand/agentforce.svg", apex: "/images/brand/platform.svg" };
const ICON: Record<string, IconType> = { data: Database, agent: Sparkle, apex: Bolt, site: Globe, voice: Speaker, code: Code, lock: Lock, user: User, shield: Shield, shopper: User };

const h2 = "text-2xl sm:text-3xl";
const block = "mt-14 sm:mt-20";

export default function About() {
  const a = copy.about;
  const total = a.sources.reduce((n, s) => n + s.count, 0);
  const pct = (n: number) => `${(n / total) * 100}%`;
  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 sm:py-16">
      <p className="kicker">{a.kicker}</p>
      <h1 className="mt-2 text-4xl sm:text-6xl">{a.heading}</h1>
      <p className="mt-5 max-w-2xl text-lg sm:text-xl">{a.intro}</p>

      {/* The headline numbers. */}
      <dl className="mt-10 grid grid-cols-2 border-l border-t border-line md:grid-cols-4">
        {a.stats.map((s) => (
          <div key={s.label} className="border-b border-r border-line px-5 py-6">
            <dd className="text-4xl font-semibold tabular-nums sm:text-5xl">{s.value}</dd>
            <dt className="kicker mt-2">{s.label}</dt>
          </div>
        ))}
      </dl>

      {/* Three sources become one customer. */}
      <section className={block}>
        <h2 className={h2}>{a.unifyHeading}</h2>
        <div className="mt-6 grid items-stretch gap-4 lg:grid-cols-[1fr_auto_1fr_auto_1fr]">
          <ul className="grid gap-3">
            {a.sources.map((s) => {
              const Icon = SOURCE[s.key].icon;
              return (
                <li key={s.key} className="card flex items-center gap-3 px-4 py-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-sm text-white" style={{ background: SOURCE[s.key].color }}>
                    <Icon className="h-5 w-5" />
                  </span>
                  <span className="mr-auto font-medium">{s.label}</span>
                  <span className="text-xl font-semibold tabular-nums">{s.count.toLocaleString("en-US")}</span>
                </li>
              );
            })}
          </ul>
          <Join />
          <div className="card flex flex-col items-center justify-center gap-2 bg-pine px-5 py-6 text-center text-pine-contrast">
            <Image src="/images/brand/data-cloud.svg" alt="" width={64} height={64} unoptimized className="h-14 w-14" />
            <p className="text-xl font-semibold">Data 360</p>
            <p className="text-[0.85rem]">{a.matchRule}</p>
          </div>
          <Join />
          <div className="card px-5 py-5">
            <div className="flex items-center gap-3">
              <Image src="/images/shopper-maya.jpg" alt="" width={112} height={112} className="h-14 w-14 rounded-full object-cover" />
              <p className="text-lg font-semibold leading-tight">{a.exampleHeading}</p>
            </div>
            <ul className="mt-4 space-y-2">
              {a.example.map((e) => (
                <li key={e.label} className="flex items-baseline gap-3">
                  <span className="w-8 text-right text-2xl font-semibold tabular-nums">{e.value}</span>
                  <span>{e.label}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Before and after on one scale: 1,936 records, then 399 customers. */}
        <figure className="card mt-4 px-5 py-5">
          <figcaption className="font-medium">{a.unifyChartTitle}</figcaption>
          <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-[0.85rem]">
            {a.sources.map((s) => (
              <li key={s.key} className="flex items-center gap-2">
                <span className="h-3 w-3 rounded-[2px]" style={{ background: SOURCE[s.key].color }} />
                {s.label}
              </li>
            ))}
          </ul>
          <div className="mt-4 space-y-4">
            <div>
              <p className="mb-1 flex justify-between text-[0.85rem]">
                <span>{a.sourcesTotalLabel}</span>
                <span className="font-semibold tabular-nums">{total.toLocaleString("en-US")}</span>
              </p>
              <div className="flex h-9 gap-[2px]">
                {a.sources.map((s) => (
                  <div
                    key={s.key}
                    title={`${s.label}: ${s.count.toLocaleString("en-US")}`}
                    className="flex items-center justify-center text-[0.8rem] font-semibold tabular-nums text-white first:rounded-l-[4px] last:rounded-r-[4px] hover:opacity-85"
                    style={{ width: pct(s.count), background: SOURCE[s.key].color }}
                  >
                    {s.count}
                  </div>
                ))}
              </div>
            </div>
            <div>
              <p className="mb-1 flex justify-between text-[0.85rem]">
                <span>{a.unifiedLabel}</span>
                <span className="font-semibold tabular-nums">{a.unifiedCount}</span>
              </p>
              <div className="h-9">
                <div title={`${a.unifiedLabel}: ${a.unifiedCount}`} className="h-full rounded-[4px] bg-ink hover:opacity-85" style={{ width: pct(a.unifiedCount) }} />
              </div>
            </div>
          </div>
        </figure>
      </section>

      {/* The path of one question: an overview strip, then each step in detail. */}
      <section data-tour="about-answer" className={block}>
        <h2 className={h2}>{a.overviewHeading}</h2>
        <ol className="mt-6 flex flex-wrap items-stretch gap-y-3">
          {a.flow.map((step, i) => (
            <li key={step.key} className="flex items-center">
              <div className={`flex h-full w-[7.2rem] flex-col items-center gap-2 rounded-sm border px-2 py-3 text-center ${IN_SALESFORCE.has(step.key) ? "border-pine" : "border-line"}`}>
                <StepMark stepKey={step.key} />
                <span className="text-[0.78rem] font-medium leading-tight">{step.where}</span>
              </div>
              {i < a.flow.length - 1 && <Arrow className="mx-1 h-4 w-4 shrink-0" />}
            </li>
          ))}
        </ol>
        <p className="mt-3 flex items-center gap-2 text-[0.9rem]">
          <Image src="/images/brand/salesforce.svg" alt="Salesforce" width={92} height={64} unoptimized className="h-6 w-auto" />
          <span className="h-3 w-3 rounded-[2px] border-[1.5px] border-pine" />
          {a.insideSalesforce}
        </p>

        <h3 className="kicker mt-10">{a.stepsHeading}</h3>
        <AboutSteps />
      </section>

      {/* Stack and safeguards as icon tiles. */}
      <section className={block}>
        <h2 className={h2}>{a.stackHeading}</h2>
        <ul className="mt-6 grid grid-cols-2 border-l border-t border-line md:grid-cols-3">
          {a.stack.map((s) => {
            const Icon = ICON[s.key];
            return (
              <li key={s.layer} className="border-b border-r border-line px-5 py-5">
                {STACK_LOGO[s.key] ? <Image src={STACK_LOGO[s.key]} alt="" width={64} height={64} unoptimized className="h-9 w-9" /> : <Icon className="h-9 w-9 p-1 text-pine" />}
                <p className="kicker mt-3">{s.layer}</p>
                <p className="mt-1 font-medium leading-snug">{s.tools}</p>
              </li>
            );
          })}
        </ul>
      </section>

      <section className={block}>
        <h2 className={h2}>{a.safeHeading}</h2>
        <ul className="mt-6 grid gap-4 md:grid-cols-3">
          {a.safe.map((s) => {
            const Icon = ICON[s.key];
            return (
              <li key={s.title} className="card px-5 py-5">
                <span className="flex h-11 w-11 items-center justify-center rounded-full bg-sun text-sun-ink">
                  <Icon className="h-6 w-6" />
                </span>
                <h3 className="mt-3 text-lg font-semibold">{s.title}</h3>
                <p className="mt-1 text-[0.9rem] text-ink-soft">{s.note}</p>
              </li>
            );
          })}
        </ul>
      </section>

      <div className="mt-12 flex flex-wrap items-center gap-3">
        <AskButton label={copy.home.assistantCta} />
        <TourButton />
        <a href={a.repoUrl} target="_blank" rel="noreferrer" className="btn btn-secondary">
          <Code className="h-5 w-5" />
          {a.repoLabel}
        </a>
      </div>
      <p className="mt-8 text-[0.9rem] text-ink-soft">{a.fictionalNote}</p>
      <p className="mt-2 text-[0.8rem] text-ink-soft">{a.trademark}</p>
    </div>
  );
}

/** The arrow between the three columns: points right on wide screens, down on narrow ones. */
function Join() {
  return (
    <div aria-hidden="true" className="flex items-center justify-center">
      <Arrow className="h-6 w-6 rotate-90 lg:rotate-0" />
    </div>
  );
}
