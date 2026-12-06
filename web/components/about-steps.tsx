import Image from "next/image";
import copy from "@/content/copy.json";
import { Bolt, Globe, Mic, Speaker, User } from "@/components/icons";

// The detailed walk through one question on the About page: for each step, what happens in words
// and a small picture of the data at that point. The example is Maya's "too tight" question.

const v = copy.about.visuals;
const SOURCE_COLOR: Record<string, string> = { loyalty: "var(--c1)", web: "var(--c2)", store: "var(--c3)" };
const LOGO: Record<string, string> = { agent: "/images/brand/agentforce.svg", apex: "/images/brand/platform.svg", data: "/images/brand/data-cloud.svg", crm: "/images/brand/salesforce.svg" };
const IN_SALESFORCE = new Set(["agent", "apex", "data", "crm"]);

const chip = "rounded-sm border border-line px-2.5 py-1 text-[0.82rem]";
const mono = "font-mono text-[0.78rem] leading-relaxed";

/** The logo or icon that stands for a step: Salesforce's own product marks where one exists. */
export function StepMark({ stepKey, className = "h-9 w-9" }: { stepKey: string; className?: string }) {
  if (LOGO[stepKey]) return <Image src={LOGO[stepKey]} alt="" width={64} height={64} unoptimized className={`${className} object-contain`} />;
  if (stepKey === "voice") return <Image src="/images/logo.png" alt="" width={64} height={64} className={`${className} rounded-full bg-sunk`} />;
  const Icon = stepKey === "shopper" ? User : stepKey === "site" ? Globe : Bolt;
  return (
    <span className={`${className} flex items-center justify-center rounded-sm bg-sunk`}>
      <Icon className="h-5 w-5" />
    </span>
  );
}

function Visual({ stepKey }: { stepKey: string }) {
  switch (stepKey) {
    case "shopper":
      return (
        <div className="space-y-3">
          <div className="flex items-end justify-end gap-2">
            <p className="rounded-sm bg-pine px-3 py-2 text-[0.9rem] text-pine-contrast">{v.question}</p>
            <Image src="/images/shopper-maya.jpg" alt="" width={72} height={72} className="h-9 w-9 rounded-full object-cover" />
          </div>
          <p className="flex items-center justify-end gap-2 text-[0.82rem] text-ink-soft">
            <Mic className="h-4 w-4" />
            {v.voiceInput}
          </p>
        </div>
      );
    case "site":
      return (
        <ol className={`${mono} space-y-1.5`}>
          {v.request.map((line, i) => (
            <li key={line} className="flex gap-2">
              <span className="text-ink-soft">{i + 1}</span>
              <span className="whitespace-pre-wrap">{line}</span>
            </li>
          ))}
        </ol>
      );
    case "agent":
      return (
        <div>
          <ul className="flex flex-wrap gap-2">
            {v.topics.map((t, i) => (
              <li key={t} className={`${chip} ${i === 0 ? "border-pine bg-pine text-pine-contrast" : ""}`}>
                {t}
              </li>
            ))}
          </ul>
          <p className="mt-3 text-[0.82rem] text-ink-soft">{v.offTopic}</p>
        </div>
      );
    case "apex": {
      const max = Math.max(...v.windows.map((w) => w.days));
      return (
        <div>
          <ul className="flex flex-wrap gap-1.5">
            {v.actions.map((x) => (
              <li key={x} className={chip}>
                {x}
              </li>
            ))}
          </ul>
          <p className="mt-4 text-[0.82rem] font-medium">{v.windowTitle}</p>
          <ul className="mt-2 space-y-1.5">
            {v.windows.map((w) => (
              <li key={w.tier} className="grid grid-cols-[3.5rem_1fr_2rem] items-center gap-2 text-[0.82rem]">
                <span>{w.tier}</span>
                <span className="h-4">
                  <span title={`${w.tier}: ${w.days} days`} className="block h-full rounded-r-[4px] bg-pine" style={{ width: `${(w.days / max) * 100}%` }} />
                </span>
                <span className="text-right font-semibold tabular-nums">{w.days}</span>
              </li>
            ))}
          </ul>
        </div>
      );
    }
    case "data":
      return (
        <div>
          <ul className="space-y-2">
            {v.linked.map((l) => (
              <li key={l.key} className="flex items-center gap-2 text-[0.9rem]">
                <span className="flex h-7 min-w-7 items-center justify-center rounded-sm px-1.5 font-semibold tabular-nums text-white" style={{ background: SOURCE_COLOR[l.key] }}>
                  {l.value}
                </span>
                {l.label}
              </li>
            ))}
          </ul>
          <p className="mt-3 border-t border-line pt-3 text-[0.9rem] font-semibold">{v.linkedResult}</p>
        </div>
      );
    case "crm":
      return (
        <ul className="space-y-2">
          {v.records.map((r) => (
            <li key={r.type} className="rounded-sm border border-line px-3 py-2">
              <p className="kicker">{r.type}</p>
              {r.lines.map((line) => (
                <p key={line} className="text-[0.88rem] leading-snug">
                  {line}
                </p>
              ))}
            </li>
          ))}
        </ul>
      );
    default:
      return (
        <div className="space-y-3">
          <div className="flex items-end gap-2">
            <Image src="/images/logo.png" alt="" width={72} height={72} className="h-9 w-9 rounded-full bg-sunk" />
            <p className="rounded-sm bg-sunk px-3 py-2 text-[0.9rem]">{v.reply}</p>
          </div>
          <ul className="flex flex-wrap gap-1.5 pl-11">
            {v.followUps.map((q) => (
              <li key={q} className={chip}>
                {q}
              </li>
            ))}
          </ul>
          <p className="flex items-center gap-2 pl-11 text-[0.82rem] text-ink-soft">
            <Speaker className="h-4 w-4" />
            {v.voiceBy}
          </p>
        </div>
      );
  }
}

export function AboutSteps() {
  return (
    <ol className="mt-6 border-t border-line">
      {copy.about.flow.map((step, i) => (
        <li key={step.key} className="grid gap-4 border-b border-line py-6 md:grid-cols-[4.5rem_1fr_minmax(0,19rem)] md:gap-6">
          <div className="flex items-center gap-3 md:flex-col md:items-start">
            <span className="text-3xl font-semibold tabular-nums leading-none">{`0${i + 1}`}</span>
            <StepMark stepKey={step.key} />
          </div>
          <div>
            <p className={`kicker ${IN_SALESFORCE.has(step.key) ? "!text-pine" : ""}`}>{step.where}</p>
            <h3 className="mt-1 text-xl font-semibold">{step.title}</h3>
            <p className="mt-2">{step.body}</p>
          </div>
          <div className="self-start rounded-sm bg-sunk p-4 md:bg-transparent md:p-0">
            <Visual stepKey={step.key} />
          </div>
          {/* The agent as it looks in Salesforce, too wide for the side column, so it runs under the words and the picture. */}
          {step.key === "agent" && (
            <figure className="md:col-span-2 md:col-start-2">
              <a href="/images/agentforce-builder.png" target="_blank" rel="noreferrer" className="block rounded-sm border-[1.5px] border-line bg-white p-2 hover:opacity-90">
                <Image src="/images/agentforce-builder.png" alt={v.builderAlt} width={2758} height={1160} sizes="(min-width: 768px) 60rem, 100vw" className="h-auto w-full" />
              </a>
              <figcaption className="mt-2 text-[0.82rem] text-ink-soft">{v.builderCaption}</figcaption>
            </figure>
          )}
        </li>
      ))}
    </ol>
  );
}
