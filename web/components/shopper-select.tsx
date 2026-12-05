"use client";

import Image from "next/image";
import copy from "@/content/copy.json";
import { isShopperKey, SHOPPERS } from "@/lib/shoppers";
import { actions, useStore } from "@/lib/store";

/** Picks which fictional shopper the visitor is signed in as. */
export function ShopperSelect({ compact = false, small = false }: { compact?: boolean; small?: boolean }) {
  const shopper = useStore((s) => s.shopper);
  return (
    <label className={`flex min-w-0 items-center ${small ? "gap-1.5" : "gap-2"}`}>
      <span className={compact ? "sr-only" : small ? "shrink-0 text-[0.78rem] text-ink-soft max-sm:sr-only" : "shrink-0 font-medium"}>{copy.assistant.signedInAs}</span>
      <Image src={`/images/shopper-${shopper}.jpg`} alt="" width={88} height={88} className={`shrink-0 rounded-full object-cover ${small ? "h-7 w-7 max-sm:hidden" : "h-11 w-11"}`} />
      <select
        value={shopper}
        onChange={(e) => isShopperKey(e.target.value) && actions.setShopper(e.target.value)}
        aria-label={copy.assistant.switchShopper}
        className={`min-w-0 cursor-pointer rounded-sm border border-line bg-surface font-medium text-ink ${small ? "min-h-8 flex-1 py-0.5 pl-2 pr-7 text-[0.82rem]" : `min-h-11 py-2 ${compact ? "max-w-[11.5rem] pl-3 pr-7 text-[0.9rem]" : "flex-1 pl-4 pr-9"}`}`}
      >
        {SHOPPERS.map((s) => (
          <option key={s.key} value={s.key}>
            {s.first_name} {s.last_name}
          </option>
        ))}
      </select>
    </label>
  );
}
