import Image from "next/image";
import copy from "@/content/copy.json";

// The architecture diagram on the About page, drawn with plain boxes so it follows the theme and
// reflows on a phone. Numbers on the arrows match the five steps a question takes.

type Block = { title: string; items: string[] };

function Box({ block, tone = "plain", children }: { block: Block; tone?: "plain" | "pine" | "sun"; children?: React.ReactNode }) {
  const head = tone === "pine" ? "bg-pine text-pine-contrast" : tone === "sun" ? "bg-sun text-sun-ink" : "bg-sunk";
  return (
    <div className="card overflow-hidden">
      <h3 className={`flex items-center gap-2 border-b border-line px-4 py-2 text-base font-semibold ${head}`}>
        {children}
        {block.title}
      </h3>
      <ul className="space-y-1 px-4 py-3 text-[0.9rem] leading-snug">
        {block.items.map((item) => (
          <li key={item} className="flex gap-2">
            <span aria-hidden="true" className="mt-[0.5em] h-1.5 w-1.5 shrink-0 bg-ink" />
            <span>{item}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Arrow({ label, both = false }: { label: string; both?: boolean }) {
  return (
    <div className="flex items-center gap-3 py-2 pl-6">
      <span aria-hidden="true" className="flex flex-col items-center text-ink">
        {both && <span className="text-lg leading-none">▲</span>}
        <span className="h-6 w-[1.5px] bg-ink" />
        <span className="text-lg leading-none">▼</span>
      </span>
      <span className="text-[0.9rem] font-medium">{label}</span>
    </div>
  );
}

export function Architecture() {
  const a = copy.about.architecture;
  const sf = a.salesforce;
  return (
    <figure aria-label={a.heading}>
      <Box block={a.browser} />
      <Arrow label={a.arrows[0]} />
      <div className="grid gap-4 md:grid-cols-[1.6fr_1fr]">
        <Box block={a.server} />
        <div>
          <Box block={a.voice} />
          <p className="px-1 pt-2 text-[0.9rem] font-medium">{a.arrows[4]}</p>
        </div>
      </div>
      <Arrow label={a.arrows[1]} both />
      <div className="rounded-sm border-[1.5px] border-pine p-4">
        <p className="kicker mb-3 !text-pine">{sf.title}</p>
        <Box block={sf.agent} tone="pine">
          <Image src="/images/logo.png" alt="" width={48} height={48} className="h-7 w-7 rounded-full bg-paper" />
        </Box>
        <Arrow label={a.arrows[2]} />
        <Box block={sf.actions} />
        <Arrow label={a.arrows[3]} both />
        <div className="grid gap-4 md:grid-cols-2">
          <Box block={sf.data} tone="sun" />
          <Box block={sf.crm} />
        </div>
      </div>
    </figure>
  );
}
