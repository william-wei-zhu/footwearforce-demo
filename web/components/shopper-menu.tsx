"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import copy from "@/content/copy.json";
import { Arrow, User } from "@/components/icons";
import { shopperByKey, SHOPPERS, type Shopper } from "@/lib/shoppers";
import { actions, useStore } from "@/lib/store";

const t = copy.assistant;
const about = (s: Shopper) => `${t.member.replace("{tier}", s.loyalty_tier)} · ${s.city}`;

/**
 * The signed-in demo shopper, shown as their photo and first name. Clicking it opens a small menu
 * with a link to the account page and the other shoppers to switch to.
 *
 * - `header`: the account menu at the far right of the site header.
 * - `panel`: a smaller one inside Puddles' panel.
 * - `page`: on the account and settings pages, where the link to the account page is left out.
 */
export function ShopperMenu({ variant = "header" }: { variant?: "header" | "panel" | "page" }) {
  const me = shopperByKey(useStore((s) => s.shopper));
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const id = useId();

  useEffect(() => {
    if (!open) return;
    const outside = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    const escape = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);

  const small = variant === "panel";
  return (
    <div className={`flex min-w-0 items-center ${small ? "gap-1.5" : "gap-2"}`}>
      {variant === "page" && <span className="shrink-0 font-medium">{t.signedInAs}</span>}
      <div ref={root} className="relative min-w-0">
        <button
          type="button"
          data-tour={variant === "header" ? "profile" : undefined}
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          aria-controls={id}
          aria-label={t.menuLabel.replace("{name}", me.first_name)}
          className={`flex cursor-pointer items-center rounded-full border-[1.5px] border-line bg-surface font-medium text-ink hover:bg-sunk ${small ? "min-h-8 gap-1.5 py-0.5 pl-0.5 pr-2 text-[0.82rem]" : "min-h-11 gap-2 py-0.5 pl-0.5 pr-3 text-[0.9rem]"}`}
        >
          <Image
            src={`/images/shopper-${me.key}.jpg`}
            alt=""
            width={88}
            height={88}
            className={`shrink-0 rounded-full object-cover ${small ? "h-7 w-7" : "h-10 w-10"}`}
          />
          <span>{me.first_name}</span>
          <svg viewBox="0 0 12 12" aria-hidden="true" className={`h-3 w-3 transition-transform ${open ? "rotate-180" : ""}`} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M2.5 4.5 6 8l3.5-3.5" />
          </svg>
        </button>

        {open && (
          <div
            id={id}
            // The tour lights this together with the button, so a shopper can be picked during its step.
            data-tour={variant === "header" ? "profile-more" : undefined}
            className={`card absolute top-full z-50 mt-1.5 w-60 overflow-hidden shadow-[4px_4px_0_var(--line)] ${variant === "header" ? "right-0" : "left-0"}`}
          >
            <div className="flex items-center gap-3 border-b-[1.5px] border-line bg-sunk px-3 py-3">
              <Image src={`/images/shopper-${me.key}.jpg`} alt="" width={88} height={88} className="h-11 w-11 shrink-0 rounded-full object-cover" />
              <p className="min-w-0 leading-tight">
                <span className="block font-semibold">{me.first_name}</span>
                <span className="block text-[0.8rem] text-ink-soft">{about(me)}</span>
              </p>
            </div>
            {variant !== "page" && (
              <Link
                href="/account"
                onClick={() => setOpen(false)}
                className="flex min-h-11 items-center gap-2.5 border-b-[1.5px] border-line px-3 py-2 text-[0.9rem] font-medium hover:bg-sun hover:text-sun-ink"
              >
                <User className="h-4.5 w-4.5 shrink-0" />
                <span className="flex-1">{t.accountDetails}</span>
                <Arrow className="h-4 w-4 shrink-0" />
              </Link>
            )}
            <p className="kicker px-3 pt-2.5">{t.switchShopper}</p>
            {SHOPPERS.filter((s) => s.key !== me.key).map((s) => (
              <button
                key={s.key}
                type="button"
                onClick={() => {
                  actions.setShopper(s.key);
                  setOpen(false);
                }}
                className="flex w-full cursor-pointer items-center gap-3 px-3 py-2.5 text-left hover:bg-sun hover:text-sun-ink"
              >
                <Image src={`/images/shopper-${s.key}.jpg`} alt="" width={88} height={88} className="h-9 w-9 shrink-0 rounded-full object-cover" />
                <span className="min-w-0 leading-tight">
                  <span className="block text-[0.9rem] font-medium">{t.switchTo.replace("{name}", s.first_name)}</span>
                  <span className="block text-[0.78rem] opacity-75">{about(s)}</span>
                </span>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
