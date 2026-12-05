import Image from "next/image";
import copy from "@/content/copy.json";
import { Arrow, Cart, Medal, Store } from "@/components/icons";
import insights from "@/lib/insights.snapshot.json";
import type { StoryId } from "@/lib/tour";

// The pictures on the tour's story cards. Every number comes from the site's own data (the About
// page's counts and the saved Insights figures), so the cards and the pages never disagree.

type IconType = (p: { className?: string }) => React.ReactNode;
const s = copy.tour.steps;
const SOURCES: { key: "loyalty" | "web" | "store"; icon: IconType; color: string }[] = [
  { key: "web", icon: Cart, color: "var(--c2)" },
  { key: "store", icon: Store, color: "var(--c3)" },
  { key: "loyalty", icon: Medal, color: "var(--c1)" },
];
const count = (key: string) => copy.about.sources.find((x) => x.key === key)?.count ?? 0;
const num = (n: number) => n.toLocaleString("en-US");

export const STORY_FIGURES = {
  noLoyalty: (insights.overlap.s ?? 0) + ((insights.overlap as Record<string, number>).w ?? 0) + ((insights.overlap as Record<string, number>).ws ?? 0),
  tooSmall: Math.round((insights.totals.tooSmall / insights.totals.returns) * 100),
  records: copy.about.sources.reduce((n, x) => n + x.count, 0),
  unified: insights.unified,
};

function Badge({ icon: Icon, color, className = "h-9 w-9" }: { icon: IconType; color: string; className?: string }) {
  return (
    <span className={`flex shrink-0 items-center justify-center rounded-sm text-white ${className}`} style={{ background: color }}>
      <Icon className="h-5 w-5" />
    </span>
  );
}

/** A link that is cut: two short lines with a gap and a slash through it. */
function Broken() {
  return (
    <svg viewBox="0 0 32 16" aria-hidden="true" className="h-4 w-6 shrink-0 text-danger" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
      <path d="M2 8h8M22 8h8M13 13l6-10" />
    </svg>
  );
}

function Down() {
  return <Arrow className="mx-auto h-5 w-5 rotate-90 text-ink-soft" />;
}

function Problem() {
  return (
    <div className="space-y-3">
      <div className="flex items-stretch justify-between gap-1">
        {SOURCES.map((src, i) => (
          <div key={src.key} className="contents">
            {i > 0 && (
              <span className="flex items-center">
                <Broken />
              </span>
            )}
            <div className="card flex min-w-0 flex-1 flex-col items-center gap-1.5 px-2 py-2.5 text-center">
              <Badge icon={src.icon} color={src.color} />
              <span className="text-[0.8rem] font-semibold leading-tight">{s.problem.systems[src.key]}</span>
            </div>
          </div>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-2">
        <p className="flex flex-col rounded-sm bg-sunk px-3 py-2">
          <span className="text-3xl font-semibold tabular-nums">{num(STORY_FIGURES.noLoyalty)}</span>
          <span className="text-[0.8rem] leading-tight text-ink-soft">{s.problem.figures.noLoyalty}</span>
        </p>
        <p className="flex flex-col rounded-sm bg-sunk px-3 py-2">
          <span className="text-3xl font-semibold tabular-nums">{STORY_FIGURES.tooSmall}%</span>
          <span className="text-[0.8rem] leading-tight text-ink-soft">{s.problem.figures.tooSmall}</span>
        </p>
      </div>
    </div>
  );
}

const PRODUCTS = [
  { key: "salesforce", name: "Salesforce", logo: "/images/brand/salesforce.svg" },
  { key: "data360", name: "Data 360", logo: "/images/brand/data-cloud.svg" },
  { key: "agentforce", name: "Agentforce", logo: "/images/brand/agentforce.svg" },
] as const;

function Platform() {
  return (
    <ul className="grid gap-2 sm:grid-cols-3">
      {PRODUCTS.map((p) => (
        <li key={p.key} className="card flex items-center gap-3 px-3 py-2.5 sm:flex-col sm:items-start sm:gap-2">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-sm border border-line bg-white">
            <Image src={p.logo} alt="" width={64} height={64} unoptimized className="h-7 w-7 object-contain" />
          </span>
          <span className="min-w-0 leading-tight">
            <span className="block font-semibold">{p.name}</span>
            <span className="block text-[0.82rem] text-ink-soft">{s.platform.tiles[p.key]}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}

function Fix() {
  return (
    <div className="space-y-2">
      <div className="grid grid-cols-3 gap-2">
        {SOURCES.map((src) => (
          <div key={src.key} className="card flex flex-col items-center gap-1 px-2 py-2 text-center sm:flex-row sm:text-left">
            <Badge icon={src.icon} color={src.color} className="h-7 w-7" />
            <span className="min-w-0 leading-tight">
              <span className="block text-lg font-semibold tabular-nums">{num(count(src.key))}</span>
              <span className="block text-[0.72rem] text-ink-soft">{copy.about.sources.find((x) => x.key === src.key)?.label}</span>
            </span>
          </div>
        ))}
      </div>
      <Down />
      <div className="grid grid-cols-[1fr_auto_1fr_auto_1fr] items-stretch gap-1.5">
        <div className="flex flex-col items-center justify-center gap-1 rounded-sm bg-pine px-2 py-2.5 text-center text-pine-contrast">
          <Image src="/images/brand/data-cloud.svg" alt="" width={48} height={48} unoptimized className="h-8 w-8" />
          <span className="text-[0.85rem] font-semibold">Data 360</span>
        </div>
        <span className="flex items-center">
          <Arrow className="h-4 w-4 text-ink-soft" />
        </span>
        <div className="card flex flex-col items-center justify-center px-2 py-2.5 text-center">
          <span className="text-2xl font-semibold tabular-nums">{num(STORY_FIGURES.unified)}</span>
          <span className="text-[0.72rem] leading-tight text-ink-soft">{s.fix.unified}</span>
        </div>
        <span className="flex items-center">
          <Arrow className="h-4 w-4 text-ink-soft" />
        </span>
        <div className="flex flex-col items-center justify-center gap-0.5 rounded-sm bg-sun px-2 py-2 text-center text-sun-ink">
          <Image src="/images/logo.png" alt="" width={72} height={72} className="h-9 w-9" />
          <span className="text-[0.85rem] font-semibold">{copy.assistant.name}</span>
          <span className="text-[0.7rem] leading-tight">{s.fix.agent}</span>
        </div>
      </div>
    </div>
  );
}

const MAYA_RECORDS = [
  { icon: Medal, color: "var(--c1)" },
  { icon: Cart, color: "var(--c2)" },
  { icon: Store, color: "var(--c3)" },
];

function Maya() {
  return (
    <div className="space-y-2">
      <div className="grid grid-cols-3 gap-2">
        {copy.about.example.map((r, i) => (
          <div key={r.label} className="card flex flex-col items-center gap-1 px-2 py-2 text-center">
            <Badge icon={MAYA_RECORDS[i].icon} color={MAYA_RECORDS[i].color} className="h-7 w-7" />
            <span className="text-xl font-semibold tabular-nums leading-none">{r.value}</span>
            <span className="text-[0.72rem] leading-tight text-ink-soft">{r.label}</span>
          </div>
        ))}
      </div>
      <Down />
      <div className="card flex items-center gap-3 bg-sunk px-3 py-2.5">
        <Image src="/images/shopper-maya.jpg" alt="" width={96} height={96} className="h-12 w-12 shrink-0 rounded-full object-cover" />
        <span className="min-w-0 leading-tight">
          <span className="block font-semibold">Maya Chen</span>
          <span className="block text-[0.85rem] text-ink-soft">{s.maya.profile}</span>
        </span>
        <Image src="/images/brand/data-cloud.svg" alt="" width={40} height={40} unoptimized className="ml-auto h-7 w-7 shrink-0" />
      </div>
    </div>
  );
}

const ART: Record<StoryId, () => React.ReactNode> = { problem: Problem, platform: Platform, fix: Fix, maya: Maya };

export function StoryArt({ id }: { id: StoryId }) {
  const Art = ART[id];
  return (
    <div aria-hidden="true">
      <Art />
    </div>
  );
}
