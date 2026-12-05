"use client";

import Image from "next/image";
import copy from "@/content/copy.json";
import { isShopperKey, SHOPPERS } from "@/lib/shoppers";
import { actions, useStore } from "@/lib/store";

/** Picks which fictional shopper the visitor is signed in as. */
export function ShopperSelect({ compact = false }: { compact?: boolean }) {
  const shopper = useStore((s) => s.shopper);
  return (
    <label className="flex min-w-0 items-center gap-2">
      <span className={compact ? "sr-only" : "shrink-0 font-medium"}>{copy.assistant.signedInAs}</span>
      <Image src={`/images/shopper-${shopper}.jpg`} alt="" width={88} height={88} className="h-11 w-11 shrink-0 rounded-full object-cover" />
      <select
        value={shopper}
        onChange={(e) => isShopperKey(e.target.value) && actions.setShopper(e.target.value)}
        aria-label={copy.assistant.switchShopper}
        className={`min-h-11 min-w-0 cursor-pointer rounded-sm border border-line bg-surface py-2 font-medium text-ink ${compact ? "max-w-[11.5rem] pl-3 pr-7 text-[0.9rem]" : "flex-1 pl-4 pr-9"}`}
      >
        {SHOPPERS.map((s) => (
          <option key={s.key} value={s.key}>
            {s.first_name} {s.last_name}, {s.loyalty_tier}
          </option>
        ))}
      </select>
    </label>
  );
}
