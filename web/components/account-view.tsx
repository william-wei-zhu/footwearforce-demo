"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { ChatOrder } from "@/app/api/orders/route";
import copy from "@/content/copy.json";
import { Cart, Sparkle } from "@/components/icons";
import { AskButton } from "@/components/ask-button";
import { productBySku, usd } from "@/lib/products";
import { formatDate, type OnlineOrder, RETURN_WINDOW_DAYS, shopperByKey } from "@/lib/shoppers";
import { useStore } from "@/lib/store";

/** What the website alone knows about the signed-in demo shopper: their profile and online orders. */
export function AccountView() {
  const shopper = shopperByKey(useStore((s) => s.shopper));
  // Orders placed in the demo, in the chat or on a product page, are read from Salesforce. One placed a
  // moment ago shows at once, from what this visit already knows, and the list is read again so it
  // matches what Salesforce holds.
  const justPlaced = useStore((s) => s.placed);
  const [fromSalesforce, setFromSalesforce] = useState<{ shopper: string; orders: ChatOrder[] } | null>(null);
  useEffect(() => {
    let current = true;
    fetch("/api/orders", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ shopper: shopper.key }) })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { orders?: ChatOrder[] } | null) => {
        if (current && data && Array.isArray(data.orders)) setFromSalesforce({ shopper: shopper.key, orders: data.orders });
      })
      .catch(() => {
        // Salesforce did not answer: the page keeps what it already shows.
      });
    return () => {
      current = false;
    };
  }, [shopper.key, justPlaced]);
  const saved = fromSalesforce?.shopper === shopper.key ? fromSalesforce.orders : [];
  const fresh = justPlaced.filter((o) => o.shopper === shopper.key && !saved.some((s) => s.order_id === o.order_id));
  const live = new Map([...fresh, ...saved].map((o) => [o.order_id, o.channel]));
  const orders: (OnlineOrder & { quantity?: number })[] = [...fresh, ...saved, ...shopper.online_orders.filter((o) => !live.has(o.order_id))];
  const facts = [
    { label: copy.account.tierLabel, value: shopper.loyalty_tier },
    { label: copy.account.pointsLabel, value: shopper.loyalty_points.toLocaleString("en-US") },
    { label: copy.account.memberSinceLabel, value: formatDate(shopper.member_since) },
    { label: copy.account.returnWindowLabel, value: `${RETURN_WINDOW_DAYS[shopper.loyalty_tier]} days` },
  ];

  return (
    <section className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-14">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-4xl sm:text-5xl">{copy.account.heading}</h1>
          <p className="mt-2 text-lg">
            {shopper.first_name}, {shopper.city}, {shopper.state}
          </p>
        </div>
      </div>

      <dl className="mt-7 grid grid-cols-2 gap-4 lg:grid-cols-4">
        {facts.map((f) => (
          <div key={f.label} className="card px-5 py-4">
            <dt className="kicker">{f.label}</dt>
            <dd className="mt-1 text-2xl font-semibold">{f.value}</dd>
          </div>
        ))}
      </dl>

      <div className="mt-10 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-3xl">{copy.account.ordersHeading}</h2>
        <AskButton label={copy.home.secondaryCta} variant="secondary" />
      </div>

      {orders.length === 0 ? (
        <p data-tour="orders" className="card mt-5 px-5 py-4">{copy.account.empty}</p>
      ) : (
        <ul data-tour="orders" className="mt-5 space-y-3">
          {orders.map((o) => {
            const product = productBySku(o.sku);
            const channel = live.get(o.order_id);
            const arrived = justPlaced.some((p) => p.order_id === o.order_id);
            const quantity = o.quantity ?? 1;
            return (
              <li key={o.order_id} className={`card flex flex-wrap items-center gap-x-6 gap-y-1 px-5 py-4 ${arrived ? "order-new" : ""}`}>
                <div className="min-w-[14rem] flex-1">
                  {product ? (
                    <Link href={`/shop/${product.slug}`} className="text-lg font-semibold underline underline-offset-4">
                      {o.product_name}
                    </Link>
                  ) : (
                    <span className="text-lg font-semibold">{o.product_name}</span>
                  )}
                  <p className="text-ink-soft">
                    Order {o.order_id}
                    {o.size ? `, size ${o.size}` : ""}
                    {quantity > 1 ? `, quantity ${quantity}` : ""}
                  </p>
                  {channel === "chat" && (
                    <p className="mt-1.5 inline-flex items-center gap-1.5 border-[1.5px] border-line bg-sun px-2 py-0.5 text-[0.78rem] font-semibold text-sun-ink">
                      <Sparkle className="h-3.5 w-3.5" />
                      {copy.account.placedInChat}
                    </p>
                  )}
                  {channel === "website" && (
                    <p className="mt-1.5 inline-flex items-center gap-1.5 border-[1.5px] border-line bg-surface px-2 py-0.5 text-[0.78rem] font-semibold">
                      <Cart className="h-3.5 w-3.5" />
                      {copy.account.placedOnSite}
                    </p>
                  )}
                </div>
                <p>Ordered {formatDate(o.order_date)}</p>
                <p>{o.delivered_date ? `${o.status} ${formatDate(o.delivered_date)}` : o.status}</p>
                <p className="font-semibold">{usd(o.unit_price * quantity)}</p>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
