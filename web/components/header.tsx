"use client";

import Image from "next/image";
import Link from "next/link";
import copy from "@/content/copy.json";
import { Chat, Moon, Sun } from "@/components/icons";
import { ShopperSelect } from "@/components/shopper-select";
import { actions } from "@/lib/store";

const NAV = [
  { href: "/shop", label: "Shop" },
  { href: "/account", label: "Account" },
  { href: "/about", label: "About" },
];

export function Header() {
  const toggleTheme = () => actions.setTheme(document.documentElement.classList.contains("dark") ? "light" : "dark");

  return (
    <header className="border-b-2 border-line bg-paper">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-5 gap-y-3 px-4 py-3 sm:px-6">
        <Link href="/" className="flex shrink-0 items-center gap-2" aria-label="FootwearForce home">
          <Image src="/images/logo.png" alt="" width={56} height={56} priority className="h-12 w-12 sm:h-14 sm:w-14" />
          <span className="text-xl font-extrabold tracking-tight sm:text-2xl">FootwearForce</span>
        </Link>

        <nav aria-label="Main" className="order-3 flex w-full items-center gap-1 xl:order-none xl:w-auto">
          {NAV.map((item) => (
            <Link key={item.href} href={item.href} className="rounded-full px-3 py-2 font-bold underline decoration-2 underline-offset-4 hover:bg-sunk">
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-2">
          <div className="hidden sm:block">
            <ShopperSelect compact />
          </div>
          <button type="button" onClick={toggleTheme} aria-label="Switch between light and dark theme" className="btn btn-secondary !min-h-11 !w-11 !px-0">
            <Sun className="hidden h-5 w-5 dark:block" />
            <Moon className="h-5 w-5 dark:hidden" />
          </button>
          <button type="button" onClick={() => actions.openAssistant()} className="btn btn-primary">
            <Chat />
            <span className="hidden sm:inline">{copy.home.headerCta}</span>
            <span className="sm:hidden">Ask</span>
          </button>
        </div>
      </div>
    </header>
  );
}
