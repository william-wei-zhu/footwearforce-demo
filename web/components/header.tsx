"use client";

import Image from "next/image";
import Link from "next/link";
import copy from "@/content/copy.json";
import { Moon, Sun } from "@/components/icons";
import { ShopperMenu } from "@/components/shopper-menu";
import { TourButton } from "@/components/tour-button";
import { actions, useStore } from "@/lib/store";

const NAV = [
  { href: "/shop", label: "Shop" },
  { href: "/insights", label: "Insights" },
  { href: "/about", label: "About" },
];

export function Header() {
  const assistantOpen = useStore((s) => s.assistantOpen);
  const toggleTheme = () =>
    actions.setTheme(
      document.documentElement.classList.contains("dark") ? "light" : "dark",
    );

  return (
    <header className="border-b border-line bg-paper">
      <p className="bg-pine px-4 py-2 text-center text-[0.7rem] font-medium uppercase tracking-[0.16em] text-pine-contrast">
        {copy.home.announcement}
      </p>
      <div className="@container mx-auto max-w-6xl px-4 py-3 sm:px-6">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <Link
            href="/"
            className="flex shrink-0 items-center gap-2"
            aria-label="FootwearForce home"
          >
            <Image
              src="/images/logo.png"
              alt=""
              width={56}
              height={56}
              priority
              className="h-10 w-10 sm:h-11 sm:w-11"
            />
            <span className="text-base font-semibold uppercase tracking-[0.12em] sm:text-lg">
              FootwearForce
            </span>
          </Link>

          <nav
            aria-label="Main"
            className="order-3 flex w-full items-center gap-1 @[1000px]:order-none @[1000px]:w-auto"
          >
            {NAV.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="px-2 py-2 text-[0.82rem] font-medium uppercase tracking-[0.1em] underline-offset-8 hover:underline"
              >
                {item.label}
              </Link>
            ))}
          </nav>

          <div className="ml-auto flex min-w-0 items-center gap-2">
            <TourButton variant="header" />
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Switch between light and dark theme"
              className="btn btn-secondary !min-h-11 !w-11 !px-0"
            >
              <Sun className="hidden h-5 w-5 dark:block" />
              <Moon className="h-5 w-5 dark:hidden" />
            </button>
            {/* Puddles' panel has its own way in when it is closed; when it is open the button would only repeat it. */}
            {!assistantOpen && (
              <button
                type="button"
                onClick={() => actions.openAssistant()}
                className="btn btn-primary max-sm:hidden"
              >
                <Image
                  src="/images/logo.png"
                  alt=""
                  width={28}
                  height={28}
                  className="h-7 w-7 rounded-full bg-paper"
                />
                <span className="hidden sm:inline">{copy.home.headerCta}</span>
                <span className="sm:hidden">Ask</span>
              </button>
            )}
            {/* Who is signed in sits at the far right, where a store's account menu goes. It links to the account page and switches shopper. */}
            <ShopperMenu />
          </div>
        </div>
      </div>
    </header>
  );
}
