import Link from "next/link";
import copy from "@/content/copy.json";
import { TourButton } from "@/components/tour-button";

const LINKS = [
  { href: "/insights", label: "Insights" },
  { href: "/about", label: "About" },
  { href: "/privacy", label: "Privacy" },
  { href: "/settings", label: "Settings" },
];

export function Footer() {
  return (
    <footer className="border-t border-line bg-sunk">
      <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 pb-36 pt-8 sm:px-6 sm:pb-8 md:flex-row md:items-center md:justify-between">
        <div>
          <p className="kicker">{copy.home.heroLabel}</p>
          <p>{copy.footer.demoLine}</p>
          <p>
            <a href="https://www.linkedin.com/in/william-wei-zhu/" target="_blank" rel="noreferrer" className="underline decoration-2 underline-offset-4">
              {copy.footer.builtBy}
            </a>
          </p>
        </div>
        <nav aria-label="Footer" className="flex flex-wrap gap-x-5 gap-y-2">
          {LINKS.map((l) => (
            <Link key={l.href} href={l.href} className="font-medium underline underline-offset-4">
              {l.label}
            </Link>
          ))}
          <TourButton variant="link" />
        </nav>
      </div>
    </footer>
  );
}
