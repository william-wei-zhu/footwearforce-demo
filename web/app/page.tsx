import Image from "next/image";
import Link from "next/link";
import copy from "@/content/copy.json";
import { AskButton } from "@/components/ask-button";
import { Box, Calendar, Drop, Medal, Ruler, Swap } from "@/components/icons";
import { RainHero } from "@/components/rain-hero";
import { productBySku, usd } from "@/lib/products";

const section = "mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16";
const TIER_STYLE: Record<string, string> = {
  Bronze: "bg-[#c98a4b] text-[#0d2219]",
  Silver: "bg-[#cfd6d2] text-[#0d2219]",
  Gold: "bg-sun text-sun-ink",
};
const HELP = [
  { icon: Ruler, label: "Fit and sizing" },
  { icon: Box, label: "Order status" },
  { icon: Calendar, label: "Return window" },
  { icon: Swap, label: "Exchanges" },
];

export default function Home() {
  const { home } = copy;
  return (
    <>
      {/* The page opens on the shoes, the way a real shoe store does. */}
      <section>
        <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10">
          <h1 className="text-3xl sm:text-4xl">{home.linesHeading}</h1>
          <ul className="mt-6 grid gap-5 md:grid-cols-3">
            {home.lines.map((line, i) => {
              const p = productBySku(line.sku)!;
              return (
                <li key={p.sku}>
                  <Link href={`/shop/${p.slug}`} className="group block">
                    <Image src={p.image} alt={p.name} width={1168} height={880} priority={i === 0} sizes="(min-width: 768px) 360px, 100vw" className="aspect-[4/3] w-full rounded-sm bg-sunk object-cover transition-opacity group-hover:opacity-90" />
                    <div className="pt-4">
                      <div className="flex items-baseline justify-between gap-3">
                        <h3 className="text-lg">{p.name}</h3>
                        <span className="font-medium">{usd(p.price)}</span>
                      </div>
                      <p className="mt-1 text-ink-soft">{line.short}</p>
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      </section>

      <section className={section}>
        <div className="card grid items-center gap-8 px-6 py-8 sm:px-10 sm:py-10 lg:grid-cols-[1.1fr_1fr]">
          <div>
            <h2 className="text-3xl sm:text-4xl">{home.assistantHeading}</h2>
            <p className="mt-4 text-lg">{home.assistantBody}</p>
            <AskButton label={home.assistantCta} className="mt-6" />
          </div>
          <ul className="grid grid-cols-2 gap-3">
            {HELP.map(({ icon: Icon, label }) => (
              <li key={label} className="flex flex-col items-center gap-2 rounded-sm bg-sunk px-3 py-6 text-center">
                <Icon className="h-8 w-8 text-pine" />
                <span className="font-medium">{label}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 sm:px-6">
        <RainHero />
      </section>

      <section className={`${section} grid items-center gap-8 lg:grid-cols-2`}>
        <div>
          <h2 className="text-3xl sm:text-4xl">{home.fitHeading}</h2>
          <p className="mt-4 text-lg">{home.fitBody}</p>
        </div>
        <FitPicture />
      </section>

      <section className="border-t border-line bg-sunk">
        <div className={section}>
          <h2 className="text-3xl sm:text-4xl">{home.loyaltyHeading}</h2>
          <ul className="mt-7 grid gap-5 md:grid-cols-3">
            {home.tiers.map((tier) => (
              <li key={tier.name} className="card flex items-center gap-4 px-5 py-5">
                <span className={`flex h-16 w-16 shrink-0 items-center justify-center rounded-full border border-line ${TIER_STYLE[tier.name]}`}>
                  <Medal className="h-8 w-8" />
                </span>
                <div>
                  <h3 className="text-xl">{tier.name}</h3>
                  <p className="text-ink-soft">{tier.line}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </section>

    </>
  );
}

/** The same runner in two shoes: a 9 in the roomy road shoe, a 9.5 in the waterproof trail shoe. */
function FitPicture() {
  const rows = [
    { sku: "FF-RR", note: "Roomier fit", size: "9", sealed: false },
    { sku: "FF-TT", note: "Sealed membrane", size: "9.5", sealed: true },
  ];
  return (
    <div className="grid grid-cols-2 gap-4">
      {rows.map((r) => {
        const p = productBySku(r.sku)!;
        return (
          <figure key={r.sku} className="card relative overflow-hidden">
            <Image src={p.image} alt={p.name} width={1168} height={880} sizes="(min-width: 1024px) 280px, 50vw" className="aspect-[4/3] w-full border-b border-line object-cover" />
            <span className="absolute right-3 top-3 flex h-14 min-w-14 items-center justify-center rounded-full border border-[#0d2219] bg-sun px-3 text-2xl font-semibold text-sun-ink sm:h-16 sm:min-w-16 sm:text-3xl">
              {r.size}
            </span>
            <figcaption className="px-4 py-3">
              <span className="block text-lg font-semibold">{p.name}</span>
              <span className="flex items-center gap-1.5 text-ink-soft">
                {r.sealed && <Drop className="h-5 w-5 shrink-0 text-rain" />}
                {r.note}
              </span>
            </figcaption>
          </figure>
        );
      })}
    </div>
  );
}
