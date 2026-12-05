"use client";

import { useState } from "react";
import copy from "@/content/copy.json";
import { SHOE_SIZES } from "@/lib/products";

/** Size picker and the demo-only bag button. Nothing is sold, and the button says so. */
export function BuyBox({ sized }: { sized: boolean }) {
  const [size, setSize] = useState<number | null>(null);
  const [pressed, setPressed] = useState(false);

  return (
    <div className="mt-7">
      {sized && (
        <fieldset>
          <legend className="font-medium">{copy.shop.sizeLabel}</legend>
          <div className="mt-2 flex flex-wrap gap-2">
            {SHOE_SIZES.map((s) => (
              <button
                key={s}
                type="button"
                aria-pressed={size === s}
                onClick={() => setSize(s)}
                className={`h-12 min-w-12 rounded-sm border border-line px-3 font-medium ${size === s ? "bg-sun text-sun-ink" : "bg-surface"}`}
              >
                {s}
              </button>
            ))}
          </div>
        </fieldset>
      )}
      <button type="button" onClick={() => setPressed(true)} className="btn btn-primary mt-6">
        {copy.shop.addToBag}
      </button>
      {pressed && (
        <p role="status" className="card rise mt-4 bg-sunk px-4 py-3">
          {copy.shop.demoNote}
        </p>
      )}
    </div>
  );
}
