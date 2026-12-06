import { accessToken } from "@/lib/agentforce";
import { productBySku } from "@/lib/products";
import { createLimiter, trustedClientIp } from "@/lib/rate-limit";
import { isShopperKey, shopperByKey, type OnlineOrder } from "@/lib/shoppers";
import type { OrderChannel } from "@/lib/store";

// The orders a shopper placed in the demo, in the chat or on a product page, read from Salesforce for
// the account page. The customer id comes from the server's own list, keyed by the persona, so the
// browser cannot name a customer.

const perIp = createLimiter(30, 60_000);

export type ChatOrder = OnlineOrder & { quantity: number; channel: OrderChannel };

const text = (v: unknown, max: number) => (typeof v === "string" ? v.slice(0, max) : "");

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as { shopper?: unknown } | null;
  if (!isShopperKey(body?.shopper)) return Response.json({ code: "invalid" }, { status: 400 });
  if (!perIp.take(trustedClientIp(request.headers), Date.now())) return Response.json({ code: "slow_down" }, { status: 429 });

  const { SF_INSTANCE_URL, SF_CLIENT_ID, SF_CLIENT_SECRET } = process.env;
  if (!SF_INSTANCE_URL || !SF_CLIENT_ID || !SF_CLIENT_SECRET) return Response.json({ code: "not_connected" }, { status: 503 });
  const config = { instanceUrl: SF_INSTANCE_URL.replace(/\/+$/, ""), clientId: SF_CLIENT_ID, clientSecret: SF_CLIENT_SECRET };

  try {
    for (const fresh of [false, true]) {
      const res = await fetch(`${config.instanceUrl}/services/apexrest/ff/orders`, {
        method: "POST",
        headers: { "content-type": "application/json", accept: "application/json", authorization: `Bearer ${await accessToken(config, fresh)}` },
        body: JSON.stringify({ customerId: shopperByKey(body.shopper).customer_id }),
        cache: "no-store",
        signal: AbortSignal.timeout(8_000),
      });
      if (res.status === 401 && !fresh) continue;
      if (!res.ok) throw new Error(`orders endpoint ${res.status}`);
      const data = (await res.json()) as { orders?: unknown };
      const orders: ChatOrder[] = [];
      for (const raw of Array.isArray(data.orders) ? data.orders.slice(0, 20) : []) {
        const o = (raw ?? {}) as Record<string, unknown>;
        // Name and price come from the site's own catalog; an order for anything else is left out.
        const product = productBySku(text(o.sku, 20));
        const id = text(o.number, 20);
        if (!product || !id) continue;
        const quantity = Number.isInteger(o.quantity) && (o.quantity as number) > 0 ? Math.min(o.quantity as number, 9) : 1;
        orders.push({
          order_id: id,
          order_date: /^\d{4}-\d{2}-\d{2}$/.test(text(o.date, 10)) ? text(o.date, 10) : "",
          delivered_date: "",
          sku: product.sku,
          product_name: product.name,
          size: text(o.size, 6),
          unit_price: product.price,
          quantity,
          status: text(o.status, 40) || "Processing",
          channel: o.channel === "website" ? "website" : "chat",
        });
      }
      return Response.json({ orders });
    }
    throw new Error("unauthorized");
  } catch (e) {
    console.error("orders not available", e instanceof Error ? e.message : e);
    return Response.json({ code: "unavailable" }, { status: 502 });
  }
}
