"use client";

import Link from "next/link";
import { useState } from "react";
import type { CheckoutResult } from "@/app/api/checkout/route";
import copy from "@/content/copy.json";
import { type Product, SHOE_SIZES, usd } from "@/lib/products";
import { shopperByKey } from "@/lib/shoppers";
import { actions, useStore } from "@/lib/store";

const QUANTITIES = [1, 2, 3];

type Outcome = { kind: "placed"; order: CheckoutResult } | { kind: "problem"; text: string } | null;

/**
 * Size, quantity and the order button. The order goes through the same Salesforce order logic as
 * ordering with Puddles in chat, so it appears on the account page either way. Nothing is charged.
 */
export function BuyBox({ product }: { product: Pick<Product, "sku" | "name" | "price" | "sized"> }) {
  const shopperKey = useStore((s) => s.shopper);
  const shopper = shopperByKey(shopperKey);
  const [size, setSize] = useState<number | null>(null);
  const [quantity, setQuantity] = useState(1);
  const [busy, setBusy] = useState(false);
  const [outcome, setOutcome] = useState<Outcome>(null);

  const pick = (fn: () => void) => {
    fn();
    setOutcome(null);
  };

  async function order() {
    if (busy) return;
    if (product.sized && size === null) {
      setOutcome({ kind: "problem", text: copy.shop.chooseSize });
      return;
    }
    setBusy(true);
    setOutcome(null);
    try {
      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ shopper: shopperKey, sku: product.sku, size: product.sized ? size : null, quantity }),
      });
      const data = (await res.json().catch(() => null)) as (CheckoutResult & { code?: string }) | null;
      if (res.ok && data?.orderId) {
        const now = new Date();
        const day = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
        actions.addPlacedOrder({
          shopper: shopperKey,
          order_id: data.orderId,
          order_date: day,
          delivered_date: "",
          sku: product.sku,
          product_name: product.name,
          size: data.size,
          unit_price: product.price,
          quantity: data.quantity,
          status: data.status,
          channel: "website",
        });
        setOutcome({ kind: "placed", order: data });
      } else {
        setOutcome({ kind: "problem", text: data?.code === "refused" || data?.code === "invalid" ? copy.shop.refused : copy.shop.unavailable });
      }
    } catch {
      setOutcome({ kind: "problem", text: copy.shop.unavailable });
    } finally {
      setBusy(false);
    }
  }

  const option = (on: boolean) => `h-12 min-w-12 rounded-sm border border-line px-3 font-medium ${on ? "bg-sun text-sun-ink" : "bg-surface"}`;
  const placed = outcome?.kind === "placed" ? outcome.order : null;
  const item = placed ? `${placed.quantity > 1 ? `${placed.quantity} x ` : ""}${product.name}${placed.size ? `, size ${placed.size}` : ""}, ${usd(placed.total)}` : "";

  return (
    <div className="mt-7">
      {product.sized && (
        <fieldset>
          <legend className="font-medium">{copy.shop.sizeLabel}</legend>
          <div className="mt-2 flex flex-wrap gap-2">
            {SHOE_SIZES.map((s) => (
              <button key={s} type="button" aria-pressed={size === s} onClick={() => pick(() => setSize(s))} className={option(size === s)}>
                {s}
              </button>
            ))}
          </div>
        </fieldset>
      )}
      <fieldset className="mt-5">
        <legend className="font-medium">{copy.shop.quantityLabel}</legend>
        <div className="mt-2 flex flex-wrap gap-2">
          {QUANTITIES.map((q) => (
            <button key={q} type="button" aria-pressed={quantity === q} onClick={() => pick(() => setQuantity(q))} className={option(quantity === q)}>
              {q}
            </button>
          ))}
        </div>
      </fieldset>
      <button type="button" onClick={order} disabled={busy} aria-busy={busy} className="btn btn-primary mt-6 disabled:opacity-70">
        {busy ? copy.shop.placing : copy.shop.placeOrder.replace("{total}", usd(product.price * quantity))}
      </button>
      <p className="mt-3 text-ink-soft">
        {copy.shop.orderingAs.replace("{name}", shopper.first_name)} {copy.shop.demoNote}
      </p>
      {outcome && (
        <div role="status" className="card rise mt-4 bg-sunk px-4 py-3">
          {placed ? (
            <>
              <p className="font-medium">{copy.shop.placed.replace("{number}", placed.orderId).replace("{item}", item)}</p>
              <Link href="/account" className="mt-1 inline-block font-medium underline underline-offset-4">
                {copy.shop.seeOrders}
              </Link>
            </>
          ) : (
            <p>{outcome.kind === "problem" && outcome.text}</p>
          )}
        </div>
      )}
    </div>
  );
}
