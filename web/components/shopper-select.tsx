"use client";

import copy from "@/content/copy.json";
import { isShopperKey, SHOPPERS } from "@/lib/shoppers";
import { actions, useStore } from "@/lib/store";

/** Picks which fictional shopper the visitor is signed in as. */
export function ShopperSelect({ compact = false }: { compact?: boolean }) {
  const shopper = useStore((s) => s.shopper);
  return (
    <label className={`flex items-center gap-2 ${compact ? "" : "flex-wrap"}`}>
      <span className={compact ? "sr-only" : "font-bold"}>{copy.assistant.signedInAs}</span>
      <select
        value={shopper}
        onChange={(e) => isShopperKey(e.target.value) && actions.setShopper(e.target.value)}
        aria-label={copy.assistant.switchShopper}
        className="min-h-11 cursor-pointer rounded-full border-2 border-line bg-surface py-2 pl-4 pr-9 font-bold text-ink"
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
